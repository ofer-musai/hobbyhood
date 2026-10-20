using BaseWebApp.Server.InfrastructureServices;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Data;

public static class GroupSchema
{
    public const int CurrentVersion = 3;

    public static async Task InitializeAsync(CommunityDbContext db)
    {
        await db.Database.OpenConnectionAsync();
        try
        {
            var connection = (SqliteConnection)db.Database.GetDbConnection();
            // IMMEDIATE serializes both the version check and all schema writes.
            using var transaction = connection.BeginTransaction(deferred: false);
            await db.Database.UseTransactionAsync(transaction);
            try
            {
                var tables = await NamesAsync(connection, transaction, "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
                var version = await ReadVersionAsync(connection, transaction);
                if (version == CurrentVersion)
                {
                    await ValidateStructureAsync(db, connection, transaction);
                    await transaction.CommitAsync();
                    return;
                }

                if (tables.Count > 0)
                {
                    await DatabaseOperations.ValidateBackupSchemaAsync(connection, transaction);
                    var legacy = tables.Contains("Connections") || tables.Contains("Meetups");
                    await DatabaseOperations.CreateSafetyBackupAsync(connection, legacy ? "before-groups" : "before-schema", hasWriteTransaction: true);
                }

                if (tables.Count == 0)
                    await ExecuteAsync(connection, transaction, db.Database.GenerateCreateScript());

                await ExecuteAsync(connection, transaction, """
                    CREATE TABLE IF NOT EXISTS "SchemaVersions" (
                        "Version" INTEGER NOT NULL PRIMARY KEY,
                        "AppliedAtUtc" TEXT NOT NULL);
                    """);

                if (version < 1)
                {
                    await ExecuteAsync(connection, transaction, GroupTables);
                    await ExecuteAsync(connection, transaction, """
                        DROP TABLE IF EXISTS "Meetups";
                        DROP TABLE IF EXISTS "Connections";
                        """);
                    await RecordAsync(connection, transaction, 1);
                }
                if (version < 2)
                {
                    await AddColumnAsync(connection, transaction, "GroupMeetups", "TimeZoneId", "TEXT NOT NULL DEFAULT 'UTC'");
                    await RecordAsync(connection, transaction, 2);
                }
                if (version < 3)
                {
                    await AddColumnAsync(connection, transaction, "Profiles", "EmailConfirmed", "INTEGER NOT NULL DEFAULT 0");
                    await AddColumnAsync(connection, transaction, "Profiles", "SecurityStamp", "TEXT NOT NULL DEFAULT ''");
                    await AddColumnAsync(connection, transaction, "Profiles", "AccessFailedCount", "INTEGER NOT NULL DEFAULT 0");
                    await AddColumnAsync(connection, transaction, "Profiles", "LockoutEnd", "TEXT NULL");
                    await AddColumnAsync(connection, transaction, "Profiles", "IsSuspended", "INTEGER NOT NULL DEFAULT 0");
                    await AddColumnAsync(connection, transaction, "Profiles", "IsAdministrator", "INTEGER NOT NULL DEFAULT 0");
                    await ExecuteAsync(connection, transaction, """
                        UPDATE "Profiles" SET "SecurityStamp" = lower(hex(randomblob(16)))
                        WHERE "SecurityStamp" IS NULL OR trim("SecurityStamp") = '';
                        CREATE TABLE IF NOT EXISTS "Reports" (
                            "Id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                            "ReporterId" INTEGER NOT NULL REFERENCES "Profiles"("Id") ON DELETE RESTRICT,
                            "GroupId" INTEGER NULL REFERENCES "Groups"("Id") ON DELETE SET NULL,
                            "SubjectProfileId" INTEGER NULL REFERENCES "Profiles"("Id") ON DELETE SET NULL,
                            "Reason" TEXT NOT NULL, "CreatedAtUtc" TEXT NOT NULL,
                            "Resolved" INTEGER NOT NULL DEFAULT 0);
                        CREATE INDEX IF NOT EXISTS "IX_Reports_GroupId" ON "Reports"("GroupId");
                        CREATE INDEX IF NOT EXISTS "IX_Reports_ReporterId" ON "Reports"("ReporterId");
                        CREATE INDEX IF NOT EXISTS "IX_Reports_SubjectProfileId" ON "Reports"("SubjectProfileId");
                        """);
                    await RecordAsync(connection, transaction, 3);
                }
                await ValidateStructureAsync(db, connection, transaction);
                await transaction.CommitAsync();
            }
            finally
            {
                await db.Database.UseTransactionAsync(null);
            }
        }
        finally
        {
            await db.Database.CloseConnectionAsync();
        }
    }

    public static async Task ValidateCurrentAsync(CommunityDbContext db)
    {
        // Read-only mode prevents a production validation from creating a missing database.
        var configured = (SqliteConnection)db.Database.GetDbConnection();
        var settings = new SqliteConnectionStringBuilder(configured.ConnectionString);
        if (settings.Mode == SqliteOpenMode.Memory || settings.DataSource == ":memory:")
        {
            await db.Database.OpenConnectionAsync();
            try
            {
                await ValidateStructureAsync(db, configured, null);
            }
            finally
            {
                await db.Database.CloseConnectionAsync();
            }
            return;
        }
        settings.Mode = SqliteOpenMode.ReadOnly;
        settings.Pooling = false;
        await using var connection = new SqliteConnection(settings.ToString());
        await connection.OpenAsync();
        await ValidateStructureAsync(db, connection, null);
    }

    internal static async Task<int> ReadVersionAsync(SqliteConnection connection, SqliteTransaction? transaction)
    {
        var tables = await NamesAsync(connection, transaction, "SELECT name FROM sqlite_master WHERE type = 'table'");
        if (!tables.Contains("SchemaVersions"))
            return 0;
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = "SELECT Version FROM SchemaVersions ORDER BY Version";
        await using var reader = await command.ExecuteReaderAsync();
        var version = 0;
        while (await reader.ReadAsync())
        {
            var next = reader.GetInt32(0);
            if (next != version + 1 || next > CurrentVersion)
                throw new InvalidOperationException("Unsupported or inconsistent database schema version.");
            version = next;
        }
        return version;
    }

    private static async Task ValidateStructureAsync(CommunityDbContext db, SqliteConnection connection, SqliteTransaction? transaction)
    {
        if (await ReadVersionAsync(connection, transaction) != CurrentVersion)
            throw new InvalidOperationException("Database schema is not current. Stop the server and run --database migrate.");
        foreach (var table in db.Model.GetRelationalModel().Tables)
        {
            var columns = await NamesAsync(connection, transaction, $"SELECT name FROM pragma_table_info('{table.Name.Replace("'", "''")}')");
            if (table.Columns.Any(column => !columns.Contains(column.Name)))
                throw new InvalidOperationException($"Database schema is incomplete: {table.Name}. Run a controlled database migration.");
            var indexes = await NamesAsync(connection, transaction, $"SELECT name FROM pragma_index_list('{table.Name.Replace("'", "''")}')");
            if (table.Indexes.Any(index => !indexes.Contains(index.Name)))
                throw new InvalidOperationException($"Database indexes are incomplete: {table.Name}.");
        }
    }

    internal static async Task<HashSet<string>> NamesAsync(SqliteConnection connection, SqliteTransaction? transaction, string sql)
    {
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = sql;
        await using var reader = await command.ExecuteReaderAsync();
        var names = new HashSet<string>(StringComparer.Ordinal);
        while (await reader.ReadAsync())
            names.Add(reader.GetString(0));
        return names;
    }

    private static async Task AddColumnAsync(SqliteConnection connection, SqliteTransaction transaction, string table, string column, string declaration)
    {
        var columns = await NamesAsync(connection, transaction, $"SELECT name FROM pragma_table_info('{table}')");
        if (!columns.Contains(column))
            await ExecuteAsync(connection, transaction, $"ALTER TABLE \"{table}\" ADD COLUMN \"{column}\" {declaration}");
    }

    private static async Task ExecuteAsync(SqliteConnection connection, SqliteTransaction transaction, string sql)
    {
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = sql;
        await command.ExecuteNonQueryAsync();
    }

    private static async Task RecordAsync(SqliteConnection connection, SqliteTransaction transaction, int version)
    {
        using var command = connection.CreateCommand();
        command.Transaction = transaction;
        command.CommandText = "INSERT INTO SchemaVersions (Version, AppliedAtUtc) VALUES ($version, $utc)";
        command.Parameters.AddWithValue("$version", version);
        command.Parameters.AddWithValue("$utc", DateTime.UtcNow.ToString("O"));
        await command.ExecuteNonQueryAsync();
    }

    private const string GroupTables = """
        CREATE TABLE IF NOT EXISTS "Groups" (
            "Id" INTEGER PRIMARY KEY AUTOINCREMENT, "OwnerId" INTEGER NOT NULL REFERENCES "Profiles"("Id") ON DELETE RESTRICT,
            "Name" TEXT NOT NULL, "Description" TEXT NOT NULL, "Hobby" TEXT NOT NULL, "Location" TEXT NOT NULL,
            "Latitude" REAL NOT NULL, "Longitude" REAL NOT NULL, "CreatedAtUtc" TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS "IX_Groups_OwnerId" ON "Groups"("OwnerId");
        CREATE INDEX IF NOT EXISTS "IX_Groups_Hobby" ON "Groups"("Hobby");
        CREATE TABLE IF NOT EXISTS "Memberships" (
            "Id" INTEGER PRIMARY KEY AUTOINCREMENT, "GroupId" INTEGER NOT NULL REFERENCES "Groups"("Id") ON DELETE CASCADE,
            "ProfileId" INTEGER NOT NULL REFERENCES "Profiles"("Id") ON DELETE RESTRICT, "Status" TEXT NOT NULL, "RequestedAtUtc" TEXT NOT NULL);
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Memberships_GroupId_ProfileId" ON "Memberships"("GroupId", "ProfileId");
        CREATE INDEX IF NOT EXISTS "IX_Memberships_ProfileId" ON "Memberships"("ProfileId");
        CREATE TABLE IF NOT EXISTS "GroupMeetups" (
            "Id" INTEGER PRIMARY KEY AUTOINCREMENT, "GroupId" INTEGER NOT NULL REFERENCES "Groups"("Id") ON DELETE CASCADE,
            "ProposedById" INTEGER NOT NULL REFERENCES "Profiles"("Id") ON DELETE RESTRICT, "StartsAtUtc" TEXT NOT NULL,
            "DurationMinutes" INTEGER NOT NULL, "Notes" TEXT NOT NULL, "Status" TEXT NOT NULL, "Revision" INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS "IX_GroupMeetups_GroupId" ON "GroupMeetups"("GroupId");
        CREATE INDEX IF NOT EXISTS "IX_GroupMeetups_ProposedById" ON "GroupMeetups"("ProposedById");
        CREATE TABLE IF NOT EXISTS "Rsvps" (
            "Id" INTEGER PRIMARY KEY AUTOINCREMENT, "MeetupId" INTEGER NOT NULL REFERENCES "GroupMeetups"("Id") ON DELETE CASCADE,
            "ProfileId" INTEGER NOT NULL REFERENCES "Profiles"("Id") ON DELETE RESTRICT);
        CREATE UNIQUE INDEX IF NOT EXISTS "IX_Rsvps_MeetupId_ProfileId" ON "Rsvps"("MeetupId", "ProfileId");
        CREATE INDEX IF NOT EXISTS "IX_Rsvps_ProfileId" ON "Rsvps"("ProfileId");
        CREATE TABLE IF NOT EXISTS "Messages" (
            "Id" INTEGER PRIMARY KEY AUTOINCREMENT, "GroupId" INTEGER NOT NULL REFERENCES "Groups"("Id") ON DELETE CASCADE,
            "AuthorId" INTEGER NOT NULL REFERENCES "Profiles"("Id") ON DELETE RESTRICT, "Text" TEXT NOT NULL, "CreatedAtUtc" TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS "IX_Messages_GroupId_Id" ON "Messages"("GroupId", "Id");
        CREATE INDEX IF NOT EXISTS "IX_Messages_AuthorId" ON "Messages"("AuthorId");
        """;
}
