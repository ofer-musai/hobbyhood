using System.Text.Json;
using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Repositories;
using BaseWebApp.Server.Services;
using BaseWebApp.Server.Filters;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

static void Require(bool condition, string message)
{
    if (!condition) throw new InvalidOperationException(message);
}

static async Task<string> Profiles(SqliteConnection connection)
{
    using var command = connection.CreateCommand();
    command.CommandText = "SELECT Id, Email, PasswordHash, Name, Bio, Location, Latitude, Longitude, Avatar, Hobbies FROM Profiles ORDER BY Id";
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

static async Task<DbUpdateException> RequireDatabaseFailure(Func<Task> operation)
{
    try { await operation(); }
    catch (DbUpdateException error) { return error; }
    throw new InvalidOperationException("An unexpected database failure was suppressed.");
}

static ExceptionContext FilterException(Exception error)
{
    var context = new ExceptionContext(new ActionContext(new DefaultHttpContext(), new RouteData(), new ActionDescriptor()), [])
    {
        Exception = error
    };
    new CommunityExceptionFilter().OnException(context);
    return context;
}

static async Task VerifyDatabaseErrors(string path)
{
    var options = new DbContextOptionsBuilder<CommunityDbContext>().UseSqlite("Data Source=" + path).Options;
    var original = new CommunityProfile { Email = "duplicate@example.test", Name = "Original" };
    await using (var first = new CommunityDbContext(options))
    await using (var second = new CommunityDbContext(options))
    {
        await GroupSchema.InitializeAsync(first);
        var firstProfiles = new ProfileRepository(first);
        var secondProfiles = new ProfileRepository(second);
        Require(await firstProfiles.FindProfileByEmailAsync(original.Email) is null
            && await secondProfiles.FindProfileByEmailAsync(original.Email) is null, "Registration race fixture already exists.");
        Require(await firstProfiles.TryAddProfileAsync(original), "Initial registration failed.");
        var duplicate = new CommunityProfile { Email = original.Email, Name = "Duplicate" };
        Require(!await secondProfiles.TryAddProfileAsync(duplicate), "A duplicate email was accepted after a stale availability check.");
        Require(second.Entry(duplicate).State == EntityState.Detached, "The rejected profile remained tracked for insertion.");
        Require(await secondProfiles.TryAddProfileAsync(new CommunityProfile { Email = "another@example.test", Name = "Another" }),
            "A rejected duplicate prevented a subsequent valid write.");
        Require(await first.Profiles.CountAsync(profile => profile.Email == original.Email) == 1, "Duplicate registration changed the existing account.");
        await first.Database.ExecuteSqlRawAsync("CREATE UNIQUE INDEX IX_Profiles_TestName ON Profiles(Name)");
    }
    await using (var db = new CommunityDbContext(options))
    {
        var error = await RequireDatabaseFailure(async () =>
            await new ProfileRepository(db).TryAddProfileAsync(new CommunityProfile { Email = "different@example.test", Name = original.Name }));
        Require(error.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 }, "The unrelated unique-constraint fixture did not fail as expected.");
        Require(!FilterException(error).ExceptionHandled, "An unrelated unique constraint was turned into a domain response.");
    }
    await using (var db = new CommunityDbContext(options))
    {
        var error = await RequireDatabaseFailure(async () =>
            await new ProfileRepository(db).TryAddProfileAsync(new CommunityProfile { Id = original.Id, Email = "primary-key@example.test", Name = "Primary key" }));
        Require(error.InnerException is SqliteException { SqliteExtendedErrorCode: 1555 }, "The primary-key fixture did not fail as expected.");
        Require(!FilterException(error).ExceptionHandled, "An unexpected write failure was marked handled.");
    }
    Console.WriteLine("Verified duplicate-email races, rejected-entry cleanup, and propagation of unrelated database failures.");

    int groupId;
    int meetingId;
    await using (var db = new CommunityDbContext(options))
    {
        var group = new HobbyGroup { OwnerId = original.Id, Name = "Concurrency group", Hobby = "Coffee", Location = "Cafe" };
        db.Groups.Add(group);
        await db.SaveChangesAsync();
        var meeting = new GroupMeetup { GroupId = group.Id, ProposedById = original.Id, StartsAtUtc = DateTime.UtcNow.AddDays(1) };
        db.GroupMeetups.Add(meeting);
        await db.SaveChangesAsync();
        groupId = group.Id;
        meetingId = meeting.Id;
    }
    await using (var stale = new CommunityDbContext(options))
    await using (var current = new CommunityDbContext(options))
    {
        var staleRepository = new GroupRepository(stale);
        var staleMeeting = await staleRepository.FindMeetupAsync(groupId, meetingId)
            ?? throw new InvalidOperationException("Concurrency fixture is missing.");
        var repository = new GroupRepository(current);
        var winner = new GroupMeetupService(repository, new ProfileRepository(current), new GroupAccess(repository), TimeProvider.System);
        await winner.DecideAsync(original.Id, groupId, meetingId, new GroupMeetupDecision { Action = MeetupAction.Confirm, Revision = 1 });

        var loser = new GroupMeetupService(staleRepository, new ProfileRepository(stale), new GroupAccess(staleRepository), TimeProvider.System);
        var error = await RequireDatabaseFailure(async () =>
            await loser.DecideAsync(original.Id, groupId, meetingId, new GroupMeetupDecision { Action = MeetupAction.Cancel, Revision = staleMeeting.Revision }));
        Require(error is DbUpdateConcurrencyException, "A stale meeting update did not reach EF optimistic-concurrency enforcement.");
        var context = FilterException(error);
        if (!context.ExceptionHandled || context.Result is not ConflictObjectResult { StatusCode: 409 } result)
            throw new InvalidOperationException("An EF concurrency failure did not produce HTTP 409.");
        Require(JsonSerializer.SerializeToElement(result.Value).GetProperty("message").GetString()
            == "This data changed or is no longer available. Refresh and try again.", "The conflict response omitted the refresh guidance.");
    }
    await using (var db = new CommunityDbContext(options))
    {
        var meeting = await db.GroupMeetups.SingleAsync(meeting => meeting.Id == meetingId);
        Require(meeting.Status == MeetupStatus.Confirmed && meeting.Revision == 2, "The stale update overwrote the committed meeting.");
    }
    Console.WriteLine("Verified real EF concurrency failures return HTTP 409 with refresh guidance and preserve the winning update.");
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
    var weekly = new GroupMeetup { StartsAtUtc = new DateTime(2026, 3, 1, 14, 0, 0, DateTimeKind.Utc), TimeZoneId = "America/New_York" };
    Require(WeeklySchedule.NextOccurrence(weekly, new DateTime(2026, 3, 7, 0, 0, 0, DateTimeKind.Utc)) == new DateTime(2026, 3, 8, 13, 0, 0, DateTimeKind.Utc), "Spring DST changed the weekly wall time.");
    Require(WeeklySchedule.NextOccurrence(weekly, new DateTime(2026, 10, 31, 0, 0, 0, DateTimeKind.Utc)) == new DateTime(2026, 11, 1, 14, 0, 0, DateTimeKind.Utc), "Autumn DST changed the weekly wall time.");
    Require(WeeklySchedule.SameSlot(weekly, new GroupMeetup { StartsAtUtc = weekly.StartsAtUtc.AddDays(7).AddHours(-1), TimeZoneId = weekly.TimeZoneId }), "Equivalent weekly slots across DST were not detected.");
    var sunday = new GroupMeetup { StartsAtUtc = new DateTime(2020, 1, 5, 0, 30, 0, DateTimeKind.Utc) };
    Require(WeeklySchedule.NextOccurrence(sunday, new DateTime(2026, 10, 18, 0, 30, 0, DateTimeKind.Utc)) == new DateTime(2026, 10, 25, 0, 30, 0, DateTimeKind.Utc), "Sunday recurrence did not advance by one week.");
    Require(WeeklySchedule.Overlaps(sunday, new GroupMeetup { StartsAtUtc = sunday.StartsAtUtc.AddHours(-1), DurationMinutes = 120 }), "Cross-week midnight overlap was not detected.");
    var missingHour = new GroupMeetup { StartsAtUtc = new DateTime(2026, 3, 1, 7, 30, 0, DateTimeKind.Utc), TimeZoneId = "America/New_York" };
    Require(WeeklySchedule.NextOccurrence(missingHour, new DateTime(2026, 3, 7, 0, 0, 0, DateTimeKind.Utc)) == new DateTime(2026, 3, 15, 6, 30, 0, DateTimeKind.Utc), "A nonexistent DST hour was not skipped safely.");
    Console.WriteLine("Verified weekly rollover, daylight-saving transitions, equivalent slots, and midnight overlap.");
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
        var meeting = new GroupMeetup { GroupId = group.Id, ProposedById = profile.Id, StartsAtUtc = new DateTime(2020, 1, 5, 15, 0, 0, DateTimeKind.Utc), Notes = "" };
        db.GroupMeetups.Add(meeting);
        db.Memberships.Add(new GroupMembership { GroupId = group.Id, ProfileId = profile.Id, Status = MembershipStatus.Member, RequestedAtUtc = DateTime.UtcNow });
        db.Messages.Add(new GroupMessage { GroupId = group.Id, AuthorId = profile.Id, Text = "Hello", CreatedAtUtc = DateTime.UtcNow });
        await db.SaveChangesAsync();
        db.Rsvps.Add(new GroupRsvp { MeetupId = meeting.Id, ProfileId = profile.Id });
        await db.SaveChangesAsync();
        await db.Database.ExecuteSqlRawAsync("ALTER TABLE GroupMeetups DROP COLUMN TimeZoneId");
        await db.Database.ExecuteSqlRawAsync("DROP TABLE SchemaVersions");
        await GroupSchema.InitializeAsync(db);
        db.ChangeTracker.Clear();
        Require((await db.GroupMeetups.SingleAsync()).TimeZoneId == "UTC" && await db.Rsvps.CountAsync() == 1, "Weekly upgrade did not preserve existing schedules and votes.");
        var repository = new GroupRepository(db);
        var profiles = new ProfileRepository(db);
        var access = new GroupAccess(repository);
        var groups = new GroupService(repository, profiles, access, TimeProvider.System);
        var meetups = new GroupMeetupService(repository, profiles, access, TimeProvider.System);
        var recurring = (await meetups.GetAsync(profile.Id, group.Id, new GroupPageQuery())).Items.Single();
        Require(recurring.StartsAtUtc > DateTime.UtcNow && recurring.GoingCount == 1, "An old schedule did not recur with its existing votes.");
        await meetups.RsvpAsync(profile.Id, group.Id, meeting.Id, new RsvpRequest { Going = false });
        await meetups.RsvpAsync(profile.Id, group.Id, meeting.Id, new RsvpRequest { Going = true });
        await meetups.DecideAsync(profile.Id, group.Id, meeting.Id, new GroupMeetupDecision { Action = MeetupAction.Confirm, Revision = 1 });
        Require((await meetups.GetAsync(profile.Id, group.Id, new GroupPageQuery())).Items.Single().Status == MeetupStatus.Confirmed, "An old weekly schedule could not be confirmed.");
        Require((await groups.GetAsync(profile.Id, group.Id, new GroupPageQuery())).Items.Single().Group.TimeOptions.Length == 1, "Discovery omitted an old recurring schedule.");
        await GroupSchema.InitializeAsync(db);
        Console.WriteLine("Verified recurring-schema upgrades preserve votes, expired anchors remain usable, and confirmation and discovery stay available.");
        db.ChangeTracker.Clear();
        db.Groups.Remove((await db.Groups.SingleAsync()));
        await db.SaveChangesAsync();
        Require(await db.Memberships.CountAsync() == 0 && await db.GroupMeetups.CountAsync() == 0 && await db.Messages.CountAsync() == 0 && await db.Rsvps.CountAsync() == 0,
            "Migrated schema did not cascade group deletion.");
        Require(await db.Profiles.CountAsync() == 1, "Deleting a group deleted its owner.");
        Console.WriteLine("Verified repeat startup, existing hobby data, and migrated-schema deletion constraints.");
    }
    await VerifyDatabaseErrors(Path.Combine(folder, "database-errors.db"));
}
finally
{
    SqliteConnection.ClearAllPools();
    Directory.Delete(folder, true);
}