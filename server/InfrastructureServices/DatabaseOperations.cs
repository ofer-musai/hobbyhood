using BaseWebApp.Server.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.InfrastructureServices;

public static class DatabaseOperations
{
    public static async Task<bool> TryRunAsync(string[] args, IServiceProvider services)
    {
        if (!args.Any(arg => arg == "--database" || arg.StartsWith("--database=", StringComparison.Ordinal)))
            return false;
        if (args.Length < 2 || args[0] != "--database")
            throw Usage();
        var operation = args[1];
        if ((operation == "migrate" && args.Length != 2)
            || (operation == "backup" && args.Length != 3)
            || (operation == "restore" && (args.Length != 4 || args[3] != "--confirm-restore"))
            || operation is not ("migrate" or "backup" or "restore"))
            throw Usage();

        using var scope = services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<CommunityDbContext>();
        if (operation == "migrate")
        {
            await GroupSchema.InitializeAsync(db);
            Console.WriteLine($"Database schema is current (version {GroupSchema.CurrentVersion}).");
            return true;
        }

        var path = RequireAbsolutePath(args[2]);
        var configured = (SqliteConnection)db.Database.GetDbConnection();
        var settings = new SqliteConnectionStringBuilder(configured.ConnectionString);
        if (settings.Mode == SqliteOpenMode.Memory || string.IsNullOrWhiteSpace(settings.DataSource) || settings.DataSource == ":memory:")
            throw new InvalidOperationException("Backup and restore require a file-backed configured database.");
        var targetPath = Path.GetFullPath(settings.DataSource);
        if (string.Equals(path, targetPath, StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("The backup path must differ from the configured database path.");
        settings.Pooling = false;
        settings.Mode = operation == "backup" ? SqliteOpenMode.ReadOnly : SqliteOpenMode.ReadWrite;
        if (operation == "backup")
        {
            await using var source = new SqliteConnection(settings.ToString());
            await source.OpenAsync();
            await ValidateBackupSchemaAsync(source);
            await WriteBackupAsync(source, path);
            Console.WriteLine($"Backup created: {path}");
            return true;
        }

        await using var backup = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = path, Mode = SqliteOpenMode.ReadOnly, Pooling = false
        }.ToString());
        await backup.OpenAsync();
        await ValidateBackupSchemaAsync(backup);

        // Exclusive locking mode retains the lock after COMMIT, allowing the online
        // backup API to restore without an active destination transaction.
        // Microsoft.Data.Sqlite treats zero as an infinite retry timeout.
        settings.DefaultTimeout = 1;
        await using var target = new SqliteConnection(settings.ToString());
        await target.OpenAsync();
        await ExecuteAsync(target, "PRAGMA locking_mode=EXCLUSIVE; BEGIN EXCLUSIVE; COMMIT;");
        await ValidateBackupSchemaAsync(target);
        var safetyPath = await CreateSafetyBackupAsync(target, "before-restore");
        backup.BackupDatabase(target);
        await RotateRestoredSecurityStampsAsync(target);
        Console.WriteLine($"Database restored. Previous database preserved at: {safetyPath}");
        return true;
    }

    private static async Task RotateRestoredSecurityStampsAsync(SqliteConnection target)
    {
        using var transaction = target.BeginTransaction(deferred: false);
        var columns = await GroupSchema.NamesAsync(target, transaction, "SELECT name FROM pragma_table_info('Profiles')");
        using var command = target.CreateCommand();
        command.Transaction = transaction;
        if (!columns.Contains("SecurityStamp"))
        {
            command.CommandText = "ALTER TABLE Profiles ADD COLUMN SecurityStamp TEXT NOT NULL DEFAULT ''";
            await command.ExecuteNonQueryAsync();
        }
        target.CreateFunction("restore_security_stamp", () => Guid.NewGuid().ToString("N"), isDeterministic: false);
        command.CommandText = "UPDATE Profiles SET SecurityStamp = restore_security_stamp()";
        await command.ExecuteNonQueryAsync();
        await ValidateBackupSchemaAsync(target, transaction);
        await transaction.CommitAsync();
    }

    internal static async Task<string?> CreateSafetyBackupAsync(SqliteConnection source, string label, bool hasWriteTransaction = false)
    {
        if (source.DataSource == ":memory:" || string.IsNullOrWhiteSpace(source.DataSource)
            || new SqliteConnectionStringBuilder(source.ConnectionString).Mode == SqliteOpenMode.Memory)
            return null;
        var destination = Path.GetFullPath(source.DataSource) + $".{label}-{DateTime.UtcNow:yyyyMMddHHmmssfff}-{Guid.NewGuid():N}.bak";
        // A second reader sees the committed, pre-migration state while the upgrader
        // holds its RESERVED write lock. The source's active write transaction cannot
        // itself be used with sqlite3_backup.
        if (hasWriteTransaction)
        {
            var settings = new SqliteConnectionStringBuilder(source.ConnectionString)
            {
                Mode = SqliteOpenMode.ReadOnly, Pooling = false
            };
            await using var reader = new SqliteConnection(settings.ToString());
            await reader.OpenAsync();
            await WriteBackupAsync(reader, destination);
        }
        else
        {
            await WriteBackupAsync(source, destination);
        }
        return destination;
    }

    private static async Task WriteBackupAsync(SqliteConnection source, string destination)
    {
        // Reserve the name atomically; SQLite normally opens existing destinations.
        using (new FileStream(destination, FileMode.CreateNew, FileAccess.Write, FileShare.None)) { }
        await using var backup = new SqliteConnection(new SqliteConnectionStringBuilder
        {
            DataSource = destination, Mode = SqliteOpenMode.ReadWrite, Pooling = false
        }.ToString());
        await backup.OpenAsync();
        source.BackupDatabase(backup);
        await ValidateBackupSchemaAsync(backup);
    }

    internal static async Task ValidateBackupSchemaAsync(SqliteConnection connection, SqliteTransaction? transaction = null)
    {
        var integrity = await GroupSchema.NamesAsync(connection, transaction, "PRAGMA integrity_check");
        if (integrity.Count != 1 || !integrity.Contains("ok"))
            throw new InvalidOperationException("SQLite integrity_check failed.");
        var columns = await GroupSchema.NamesAsync(connection, transaction, "SELECT name FROM pragma_table_info('Profiles')");
        if (new[] { "Id", "Email", "PasswordHash", "Name", "Bio", "Location", "Latitude", "Longitude", "Avatar", "Hobbies" }.Any(column => !columns.Contains(column)))
            throw new InvalidOperationException("Not a supported community database: Profiles schema is missing or incomplete.");
        var version = await GroupSchema.ReadVersionAsync(connection, transaction);
        if (version >= 1)
        {
            foreach (var (table, required) in GroupColumns)
                await RequireColumnsAsync(connection, transaction, table, required);
        }
        if (version >= 2)
            await RequireColumnsAsync(connection, transaction, "GroupMeetups", ["TimeZoneId"]);
        if (version >= 3)
        {
            await RequireColumnsAsync(connection, transaction, "Profiles",
                ["EmailConfirmed", "SecurityStamp", "AccessFailedCount", "LockoutEnd", "IsSuspended", "IsAdministrator"]);
            await RequireColumnsAsync(connection, transaction, "Reports",
                ["Id", "ReporterId", "GroupId", "SubjectProfileId", "Reason", "CreatedAtUtc", "Resolved"]);
            var indexes = await GroupSchema.NamesAsync(connection, transaction, "SELECT name FROM pragma_index_list('Reports')");
            if (new[] { "IX_Reports_GroupId", "IX_Reports_ReporterId", "IX_Reports_SubjectProfileId" }.Any(index => !indexes.Contains(index)))
                throw new InvalidOperationException("Database report indexes are incomplete.");
        }
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = "PRAGMA foreign_key_check";
        await using var reader = await command.ExecuteReaderAsync();
        if (await reader.ReadAsync())
            throw new InvalidOperationException("SQLite foreign_key_check failed.");
    }

    private static async Task ExecuteAsync(SqliteConnection connection, string sql)
    {
        using var command = connection.CreateCommand();
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync();
    }

    private static async Task RequireColumnsAsync(SqliteConnection connection, SqliteTransaction? transaction, string table, string[] required)
    {
        var columns = await GroupSchema.NamesAsync(connection, transaction, $"SELECT name FROM pragma_table_info('{table}')");
        if (required.Any(column => !columns.Contains(column)))
            throw new InvalidOperationException($"Unsupported or incomplete database table: {table}.");
    }

    private static readonly Dictionary<string, string[]> GroupColumns = new()
    {
        ["Groups"] = ["Id", "OwnerId", "Name", "Description", "Hobby", "Location", "Latitude", "Longitude", "CreatedAtUtc"],
        ["Memberships"] = ["Id", "GroupId", "ProfileId", "Status", "RequestedAtUtc"],
        ["GroupMeetups"] = ["Id", "GroupId", "ProposedById", "StartsAtUtc", "DurationMinutes", "Notes", "Status", "Revision"],
        ["Rsvps"] = ["Id", "MeetupId", "ProfileId"],
        ["Messages"] = ["Id", "GroupId", "AuthorId", "Text", "CreatedAtUtc"]
    };

    private static string RequireAbsolutePath(string path)
    {
        if (!Path.IsPathFullyQualified(path))
            throw new ArgumentException("A fully qualified absolute backup path is required.");
        return Path.GetFullPath(path);
    }

    private static ArgumentException Usage() => new(
        "Usage: --database migrate | --database backup <absolute destination> | --database restore <absolute backup path> --confirm-restore. Stop every server process before restore.");
}
