using System.Text.Json;
using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

static void Require(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}

static async Task<string> Profiles(SqliteConnection connection)
{
    using var command = connection.CreateCommand();
    command.CommandText = "SELECT * FROM Profiles ORDER BY Id";
    using var reader = await command.ExecuteReaderAsync();
    var rows = new List<object[]>();
    while (await reader.ReadAsync())
    {
        var values = new object[reader.FieldCount];
        reader.GetValues(values);
        rows.Add(values);
    }
    return JsonSerializer.Serialize(rows);
}

static async Task<HashSet<string>> Tables(SqliteConnection connection)
{
    using var command = connection.CreateCommand();
    command.CommandText = "SELECT name FROM sqlite_master WHERE type = 'table'";
    using var reader = await command.ExecuteReaderAsync();
    var names = new HashSet<string>();
    while (await reader.ReadAsync()) names.Add(reader.GetString(0));
    return names;
}

static async Task VerifyUpgrade(string path)
{
    var backupPath = Directory.GetFiles(Path.GetDirectoryName(path)!, Path.GetFileName(path) + ".before-groups-*.bak").Order().Last();
    await using var current = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = path, Mode = SqliteOpenMode.ReadOnly }.ToString());
    await using var backup = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = backupPath, Mode = SqliteOpenMode.ReadOnly }.ToString());
    await current.OpenAsync();
    await backup.OpenAsync();
    Require(await Profiles(current) == await Profiles(backup), "Profile data changed during upgrade.");
    var originalTables = await Tables(backup);
    Require(originalTables.Contains("Connections") && originalTables.Contains("Meetups"), "Backup is missing the original tables.");
    var tables = await Tables(current);
    Require(!tables.Contains("Connections") && !tables.Contains("Meetups"), "Legacy tables remain after upgrade.");
    Require(new[] { "Profiles", "Groups", "Memberships", "GroupMeetups", "Rsvps", "Messages" }.All(tables.Contains), "A group table is missing.");
    Console.WriteLine("Verified backup, unchanged profiles, new group tables, and removal of legacy tables.");
}

if (args.Length > 0)
{
    await VerifyUpgrade(Path.GetFullPath(args[0]));
    return;
}

var folder = Path.Combine(Path.GetTempPath(), "hobbyhood-schema-" + Guid.NewGuid());
Directory.CreateDirectory(folder);
var databasePath = Path.Combine(folder, "community.db");
try
{
    var options = new DbContextOptionsBuilder<CommunityDbContext>().UseSqlite("Data Source=" + databasePath).Options;
    await using (var db = new CommunityDbContext(options))
    {
        await db.Database.ExecuteSqlRawAsync("""
            CREATE TABLE Profiles (Id INTEGER PRIMARY KEY AUTOINCREMENT, Email TEXT NOT NULL, PasswordHash TEXT NOT NULL,
                Name TEXT NOT NULL, Bio TEXT NOT NULL, Location TEXT NOT NULL, Latitude REAL NOT NULL, Longitude REAL NOT NULL,
                Avatar TEXT NOT NULL, Hobbies TEXT NOT NULL);
            CREATE UNIQUE INDEX IX_Profiles_Email ON Profiles(Email);
            INSERT INTO Profiles VALUES(1, 'preserved@example.test', 'unchanged-password-hash', 'Existing Neighbor', 'Existing biography',
                'Tel Aviv', 32.0567, 34.77, '', '["Coffee"]');
            CREATE TABLE Connections (Id INTEGER PRIMARY KEY, FromId INTEGER REFERENCES Profiles(Id), ToId INTEGER REFERENCES Profiles(Id));
            CREATE TABLE Meetups (Id INTEGER PRIMARY KEY, ConnectionId INTEGER REFERENCES Connections(Id));
            INSERT INTO Connections VALUES(1,1,1);
            INSERT INTO Meetups VALUES(1,1);
            """);
        await GroupSchema.InitializeAsync(db);
        await VerifyUpgrade(databasePath);
        await GroupSchema.InitializeAsync(db);
        Require(Directory.GetFiles(folder, "*.bak").Length == 1, "Repeat startup created an unnecessary backup.");
        var profile = await db.Profiles.SingleAsync();
        Require(profile.Hobbies.SequenceEqual(["Coffee"]), "Existing hobbies could not be read.");
        var group = new HobbyGroup { OwnerId = profile.Id, Name = "Migrated group", Hobby = "Coffee", Location = "Public cafe", Description = "", CreatedAtUtc = DateTime.UtcNow };
        db.Groups.Add(group);
        await db.SaveChangesAsync();
        var meeting = new GroupMeetup { GroupId = group.Id, ProposedById = profile.Id, StartsAtUtc = DateTime.UtcNow.AddDays(1), Notes = "" };
        db.GroupMeetups.Add(meeting);
        db.Memberships.Add(new GroupMembership { GroupId = group.Id, ProfileId = profile.Id, Status = "member", RequestedAtUtc = DateTime.UtcNow });
        db.Messages.Add(new GroupMessage { GroupId = group.Id, AuthorId = profile.Id, Text = "Hello", CreatedAtUtc = DateTime.UtcNow });
        await db.SaveChangesAsync();
        db.Rsvps.Add(new GroupRsvp { MeetupId = meeting.Id, ProfileId = profile.Id });
        await db.SaveChangesAsync();
        db.ChangeTracker.Clear();
        db.Groups.Remove((await db.Groups.SingleAsync()));
        await db.SaveChangesAsync();
        Require(await db.Memberships.CountAsync() == 0 && await db.GroupMeetups.CountAsync() == 0 && await db.Messages.CountAsync() == 0 && await db.Rsvps.CountAsync() == 0,
            "Migrated schema did not cascade group deletion.");
        Require(await db.Profiles.CountAsync() == 1, "Deleting a group deleted its owner.");
        Console.WriteLine("Verified repeat startup, existing hobby data, and migrated-schema deletion constraints.");
    }
}
finally
{
    SqliteConnection.ClearAllPools();
    Directory.Delete(folder, true);
}