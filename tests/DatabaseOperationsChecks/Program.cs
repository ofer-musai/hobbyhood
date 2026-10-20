using BaseWebApp.Server.Data;
using BaseWebApp.Server.InfrastructureServices;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

var folder = Path.GetFullPath(Path.Combine("tests", "DatabaseOperationsChecks", ".runs", Guid.NewGuid().ToString("N")));
Directory.CreateDirectory(folder);
try
{
    await CheckFreshAsync();
    await CheckLegacyAsync();
    await CheckUnversionedCurrentAsync();
    await CheckRollbackAsync();
    await CheckConcurrentMigrationsAsync();
    await CheckOperationsAsync();
    await CheckLegacyRestoreAsync();
    Console.WriteLine("DatabaseOperationsChecks: all checks passed.");
}
finally
{
    SqliteConnection.ClearAllPools();
    Directory.Delete(folder, recursive: true);
}

CommunityDbContext Context(string path) => new(new DbContextOptionsBuilder<CommunityDbContext>()
    .UseSqlite(ConnectionString(path)).Options);

string ConnectionString(string path) => new SqliteConnectionStringBuilder
{
    DataSource = path, Pooling = false, DefaultTimeout = 1
}.ToString();

async Task<SqliteConnection> OpenAsync(string path)
{
    var connection = new SqliteConnection(ConnectionString(path));
    await connection.OpenAsync();
    return connection;
}

async Task ExecuteAsync(SqliteConnection connection, string sql)
{
    using var command = connection.CreateCommand();
    command.CommandText = sql;
    await command.ExecuteNonQueryAsync();
}

async Task<long> CountAsync(SqliteConnection connection, string sql)
{
    using var command = connection.CreateCommand();
    command.CommandText = sql;
    return Convert.ToInt64(await command.ExecuteScalarAsync());
}

void Require(bool condition, string message)
{
    if (!condition)
        throw new InvalidOperationException(message);
}

async Task RejectAsync<T>(Func<Task> action) where T : Exception
{
    try
    {
        await action();
    }
    catch (T)
    {
        return;
    }
    throw new InvalidOperationException($"Expected {typeof(T).Name}.");
}

async Task CheckFreshAsync()
{
    var path = Path.Combine(folder, "fresh.db");
    await using var db = Context(path);
    await RejectAsync<SqliteException>(() => GroupSchema.ValidateCurrentAsync(db));
    Require(!File.Exists(path), "Validation created a missing database.");
    await GroupSchema.InitializeAsync(db);
    await GroupSchema.ValidateCurrentAsync(db);
    await GroupSchema.InitializeAsync(db);
    Require(Directory.GetFiles(folder, "fresh.db.*.bak").Length == 0, "Fresh/repeat startup created a backup.");
    await using var connection = await OpenAsync(path);
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM SchemaVersions") == GroupSchema.CurrentVersion, "Missing schema history.");
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM pragma_table_info('Profiles') WHERE name IN ('EmailConfirmed','SecurityStamp','AccessFailedCount','LockoutEnd','IsSuspended','IsAdministrator')") == 6, "Missing account columns.");
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM pragma_index_list('Reports') WHERE name LIKE 'IX_Reports_%'") == 3, "Missing report indexes.");
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM pragma_foreign_key_list('Reports') WHERE (\"from\"='ReporterId' AND on_delete='RESTRICT') OR (\"from\" IN ('GroupId','SubjectProfileId') AND on_delete='SET NULL')") == 3, "Incorrect report relationships.");
    await ExecuteAsync(connection, "DROP INDEX IX_Reports_ReporterId");
    await RejectAsync<InvalidOperationException>(() => GroupSchema.ValidateCurrentAsync(db));
}

async Task CreateLegacyAsync(string path)
{
    await using var connection = await OpenAsync(path);
    await ExecuteAsync(connection, """
        PRAGMA journal_mode=WAL;
        CREATE TABLE Profiles (
            Id INTEGER PRIMARY KEY AUTOINCREMENT, Email TEXT NOT NULL, PasswordHash TEXT NOT NULL,
            Name TEXT NOT NULL, Bio TEXT NOT NULL, Location TEXT NOT NULL, Latitude REAL NOT NULL,
            Longitude REAL NOT NULL, Avatar TEXT NOT NULL, Hobbies TEXT NOT NULL);
        CREATE UNIQUE INDEX IX_Profiles_Email ON Profiles(Email);
        CREATE TABLE Connections (Id INTEGER PRIMARY KEY, FromId INTEGER REFERENCES Profiles(Id), ToId INTEGER REFERENCES Profiles(Id));
        CREATE TABLE Meetups (Id INTEGER PRIMARY KEY, ConnectionId INTEGER REFERENCES Connections(Id));
        INSERT INTO Profiles VALUES (1,'one@example.test','hash','One','bio','place',1,2,'avatar','["Walking"]');
        INSERT INTO Profiles VALUES (2,'two@example.test','hash2','Two','bio2','place2',3,4,'avatar2','[]');
        INSERT INTO Connections VALUES (1,1,2);
        INSERT INTO Meetups VALUES (1,1);
        """);
}

async Task CheckLegacyAsync()
{
    var path = Path.Combine(folder, "legacy.db");
    await CreateLegacyAsync(path);
    await using var db = Context(path);
    await RejectAsync<InvalidOperationException>(() => GroupSchema.ValidateCurrentAsync(db));
    await GroupSchema.InitializeAsync(db);
    await GroupSchema.ValidateCurrentAsync(db);
    await GroupSchema.InitializeAsync(db);
    var backups = Directory.GetFiles(folder, "legacy.db.before-groups-*.bak");
    Require(backups.Length == 1, "Legacy migration must have exactly one backup.");
    await using var old = await OpenAsync(backups.Single());
    Require(await CountAsync(old, "SELECT COUNT(*) FROM Profiles") == 2, "Legacy backup lost profiles.");
    Require(await CountAsync(old, "SELECT COUNT(*) FROM Meetups") == 1, "Legacy backup lost meetups.");
    Require(await CountAsync(old, "SELECT COUNT(*) FROM Connections") == 1, "Legacy backup lost connections.");
    Require(await CountAsync(old, "SELECT COUNT(*) FROM sqlite_master WHERE name='SchemaVersions'") == 0, "Backup was taken after schema changes.");
    await using var current = await OpenAsync(path);
    Require(await CountAsync(current, "SELECT COUNT(*) FROM Profiles WHERE (Id=1 AND Email='one@example.test' AND PasswordHash='hash' AND Hobbies='[\"Walking\"]') OR (Id=2 AND Email='two@example.test' AND PasswordHash='hash2')") == 2, "Existing profile fields changed.");
    Require(await CountAsync(current, "SELECT COUNT(DISTINCT SecurityStamp) FROM Profiles WHERE length(SecurityStamp)=32") == 2, "Security stamps must be unique, random, and nonempty.");
    Require(await CountAsync(current, "SELECT COUNT(*) FROM Profiles WHERE EmailConfirmed=0 AND AccessFailedCount=0 AND LockoutEnd IS NULL AND IsSuspended=0 AND IsAdministrator=0") == 2, "Unsafe account migration defaults.");
    Require(await CountAsync(current, "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('Connections','Meetups')") == 0, "Migration did not remove legacy tables after backing them up.");
}

async Task CheckUnversionedCurrentAsync()
{
    var path = Path.Combine(folder, "unversioned.db");
    await using var db = Context(path);
    await db.Database.EnsureCreatedAsync();
    await using (var connection = await OpenAsync(path))
    {
        await ExecuteAsync(connection, """
            INSERT INTO Profiles (Email,PasswordHash,Name,Bio,Location,Latitude,Longitude,Avatar,Hobbies,EmailConfirmed,SecurityStamp,AccessFailedCount,IsSuspended,IsAdministrator)
            VALUES ('current@example.test','hash','Current','','',0,0,'','[]',1,'existing-stamp',0,0,0);
            ALTER TABLE GroupMeetups DROP COLUMN TimeZoneId;
            """);
    }
    await GroupSchema.InitializeAsync(db);
    await GroupSchema.ValidateCurrentAsync(db);
    await using var current = await OpenAsync(path);
    Require(await CountAsync(current, "SELECT COUNT(*) FROM Profiles WHERE EmailConfirmed=1 AND SecurityStamp='existing-stamp'") == 1, "Existing account state changed.");
    Require(await CountAsync(current, "SELECT COUNT(*) FROM pragma_table_info('GroupMeetups') WHERE name='TimeZoneId'") == 1, "Weekly schema migration missing.");
    Require(Directory.GetFiles(folder, "unversioned.db.before-schema-*.bak").Length == 1, "Unversioned current database was not backed up.");
    await ExecuteAsync(current, "INSERT INTO SchemaVersions VALUES (4,'future')");
    await RejectAsync<InvalidOperationException>(() => GroupSchema.InitializeAsync(db));
    await RejectAsync<InvalidOperationException>(() => GroupSchema.ValidateCurrentAsync(db));
}

async Task CheckRollbackAsync()
{
    var path = Path.Combine(folder, "rollback.db");
    await CreateLegacyAsync(path);
    await using var db = Context(path);
    await using var connection = await OpenAsync(path);
    await ExecuteAsync(connection, "CREATE TABLE Reports (Id INTEGER PRIMARY KEY)");
    await RejectAsync<SqliteException>(() => GroupSchema.InitializeAsync(db));
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM sqlite_master WHERE name='SchemaVersions'") == 0, "Failed migration left partial version history.");
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM pragma_table_info('Profiles') WHERE name='SecurityStamp'") == 0, "Failed migration left partial account changes.");
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM Profiles") == 2, "Failed migration lost data.");
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM Connections") == 1, "Failed migration did not restore legacy connections.");
    Require(await CountAsync(connection, "SELECT COUNT(*) FROM Meetups") == 1, "Failed migration did not restore legacy meetups.");
}

async Task CheckConcurrentMigrationsAsync()
{
    var path = Path.Combine(folder, "concurrent.db");
    await CreateLegacyAsync(path);
    await Task.WhenAll(Enumerable.Range(0, 2).Select(_ => Task.Run(async () =>
    {
        await using var db = Context(path);
        await GroupSchema.InitializeAsync(db);
    })));
    Require(Directory.GetFiles(folder, "concurrent.db.before-groups-*.bak").Length == 1, "Concurrent upgraders created duplicate backups.");
    await using var current = await OpenAsync(path);
    Require(await CountAsync(current, "SELECT COUNT(*) FROM SchemaVersions") == GroupSchema.CurrentVersion, "Concurrent migrations produced invalid version history.");
}

async Task CheckOperationsAsync()
{
    var path = Path.Combine(folder, "operations.db");
    var backup = Path.Combine(folder, "online.bak");
    using var services = new ServiceCollection().AddDbContext<CommunityDbContext>(options => options.UseSqlite(ConnectionString(path))).BuildServiceProvider();
    Require(!await DatabaseOperations.TryRunAsync([], services), "Normal startup was handled as a command.");
    await RejectAsync<ArgumentException>(() => DatabaseOperations.TryRunAsync(["--database"], services));
    await RejectAsync<ArgumentException>(() => DatabaseOperations.TryRunAsync(["--database", "nope"], services));
    await RejectAsync<ArgumentException>(() => DatabaseOperations.TryRunAsync(["--database=backup"], services));
    await RejectAsync<ArgumentException>(() => DatabaseOperations.TryRunAsync(["--database", "restore", backup], services));
    await RejectAsync<ArgumentException>(() => DatabaseOperations.TryRunAsync(["--database", "backup", "relative.bak"], services));
    Require(await DatabaseOperations.TryRunAsync(["--database", "migrate"], services), "Migrate command was not handled.");
    await using (var writer = await OpenAsync(path))
    {
        await ExecuteAsync(writer, """
            PRAGMA journal_mode=WAL;
            PRAGMA wal_autocheckpoint=0;
            INSERT INTO Profiles (Email,PasswordHash,Name,Bio,Location,Latitude,Longitude,Avatar,Hobbies,EmailConfirmed,SecurityStamp,AccessFailedCount,IsSuspended,IsAdministrator)
            VALUES ('wal@example.test','hash','WAL','Restored bio','Original place',1,2,'avatar','["Walking"]',1,'wal-stamp',2,0,1),
                   ('other@example.test','other-hash','Other','','',3,4,'','[]',0,'other-stamp',0,0,0);
            INSERT INTO Groups (OwnerId,Name,Description,Hobby,Location,Latitude,Longitude,CreatedAtUtc)
            SELECT Id,'Original group','Original content','Walking','Original place',1,2,'2026-10-20 00:00:00'
            FROM Profiles WHERE Email='wal@example.test';
            """);
        Require(File.Exists(path + "-wal") && new FileInfo(path + "-wal").Length > 0, "WAL fixture has no uncheckpointed data.");
        await DatabaseOperations.TryRunAsync(["--database", "backup", backup], services);
        await RejectAsync<IOException>(() => DatabaseOperations.TryRunAsync(["--database", "backup", backup], services));
        await using var snapshot = await OpenAsync(backup);
        Require(await CountAsync(snapshot, "SELECT COUNT(*) FROM Profiles WHERE Name='WAL'") == 1, "Online backup lost WAL content.");
        await ExecuteAsync(writer, """
            UPDATE Profiles SET Name='Changed', SecurityStamp='revoked-stamp-' || Id;
            UPDATE Groups SET Name='Changed group', Description='Changed content';
            """);
        using var busy = writer.BeginTransaction(deferred: false);
        await RejectAsync<SqliteException>(() => DatabaseOperations.TryRunAsync(["--database", "restore", backup, "--confirm-restore"], services));
        busy.Rollback();
        // A WAL reader, not just another writer, must prevent an offline restore.
        using var read = writer.BeginTransaction(deferred: true);
        using var readCommand = writer.CreateCommand();
        readCommand.Transaction = read;
        readCommand.CommandText = "SELECT COUNT(*) FROM Profiles";
        await readCommand.ExecuteScalarAsync();
        await RejectAsync<SqliteException>(() => DatabaseOperations.TryRunAsync(["--database", "restore", backup, "--confirm-restore"], services));
        read.Rollback();
    }
    var invalid = Path.Combine(folder, "unrelated.db");
    await using (var unrelated = await OpenAsync(invalid))
        await ExecuteAsync(unrelated, "CREATE TABLE Unrelated (Id INTEGER PRIMARY KEY)");
    await RejectAsync<InvalidOperationException>(() => DatabaseOperations.TryRunAsync(["--database", "restore", invalid, "--confirm-restore"], services));
    Require(Directory.GetFiles(folder, "operations.db.before-restore-*.bak").Length == 0, "Invalid restore changed target or created safety backup.");
    await DatabaseOperations.TryRunAsync(["--database", "restore", backup, "--confirm-restore"], services);
    await using var restored = await OpenAsync(path);
    Require(await CountAsync(restored, "SELECT COUNT(*) FROM Profiles WHERE Name='WAL'") == 1, "Restore did not replace data.");
    Require(await CountAsync(restored, "SELECT COUNT(*) FROM Profiles WHERE Email='wal@example.test' AND PasswordHash='hash' AND Name='WAL' AND Bio='Restored bio' AND Location='Original place' AND Latitude=1 AND Longitude=2 AND Avatar='avatar' AND Hobbies='[\"Walking\"]' AND EmailConfirmed=1 AND AccessFailedCount=2 AND IsSuspended=0 AND IsAdministrator=1") == 1, "Stamp rotation changed restored profile/account fields.");
    Require(await CountAsync(restored, "SELECT COUNT(*) FROM Profiles WHERE Email='other@example.test' AND PasswordHash='other-hash' AND Name='Other'") == 1, "Restore lost another profile.");
    Require(await CountAsync(restored, "SELECT COUNT(DISTINCT SecurityStamp) FROM Profiles WHERE length(SecurityStamp)=32 AND SecurityStamp NOT IN ('wal-stamp','other-stamp','revoked-stamp-1','revoked-stamp-2')") == 2, "Restore did not generate a fresh unique security stamp for every profile.");
    Require(await CountAsync(restored, "SELECT COUNT(*) FROM Groups WHERE Name='Original group' AND Description='Original content'") == 1, "Restore did not preserve normal group content.");
    var safety = Directory.GetFiles(folder, "operations.db.before-restore-*.bak").Single();
    await using var previous = await OpenAsync(safety);
    Require(await CountAsync(previous, "SELECT COUNT(*) FROM Profiles WHERE Name='Changed' AND SecurityStamp='revoked-stamp-' || Id") == 2, "Pre-restore backup lost current WAL data or changed original stamps.");
    await using var originalBackup = await OpenAsync(backup);
    Require(await CountAsync(originalBackup, "SELECT COUNT(*) FROM Profiles WHERE SecurityStamp IN ('wal-stamp','other-stamp')") == 2, "Restore modified input backup stamps.");
    await using var db = Context(path);
    await GroupSchema.ValidateCurrentAsync(db);
}

async Task CheckLegacyRestoreAsync()
{
    var path = Path.Combine(folder, "legacy-restore-target.db");
    var backup = Path.Combine(folder, "legacy-restore-source.bak");
    await CreateLegacyAsync(backup);
    using var services = new ServiceCollection().AddDbContext<CommunityDbContext>(options => options.UseSqlite(ConnectionString(path))).BuildServiceProvider();
    await DatabaseOperations.TryRunAsync(["--database", "migrate"], services);
    await DatabaseOperations.TryRunAsync(["--database", "restore", backup, "--confirm-restore"], services);
    await using (var restored = await OpenAsync(path))
    {
        Require(await CountAsync(restored, "SELECT COUNT(DISTINCT SecurityStamp) FROM Profiles WHERE length(SecurityStamp)=32") == 2, "Legacy restore did not initialize unique security stamps.");
        Require(await CountAsync(restored, "SELECT COUNT(*) FROM Profiles WHERE Email IN ('one@example.test','two@example.test')") == 2, "Legacy stamp rotation lost profile data.");
        Require(await CountAsync(restored, "SELECT COUNT(*) FROM Meetups") == 1, "Legacy stamp rotation changed restored content.");
    }
    await using (var source = await OpenAsync(backup))
        Require(await CountAsync(source, "SELECT COUNT(*) FROM pragma_table_info('Profiles') WHERE name='SecurityStamp'") == 0, "Legacy restore modified its input backup.");
    await DatabaseOperations.TryRunAsync(["--database", "migrate"], services);
    await using var db = Context(path);
    await GroupSchema.ValidateCurrentAsync(db);
}
