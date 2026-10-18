using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Data;

public static class GroupSchema
{
    public static async Task InitializeAsync(CommunityDbContext db)
    {
        await db.Database.EnsureCreatedAsync();
        await db.Database.OpenConnectionAsync();
        var connection = (SqliteConnection)db.Database.GetDbConnection();
        using var command = connection.CreateCommand();
        command.CommandText = "SELECT COUNT(*) FROM sqlite_master WHERE type = 'table' AND name IN ('Connections', 'Meetups')";
        var legacy = Convert.ToInt32(await command.ExecuteScalarAsync()) > 0;
        if (legacy && connection.DataSource != ":memory:")
        {
            var backupPath = Path.GetFullPath(connection.DataSource) + $".before-groups-{DateTime.UtcNow:yyyyMMddHHmmssfff}.bak";
            using var backup = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = backupPath }.ToString());
            await backup.OpenAsync();
            connection.BackupDatabase(backup);
        }
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Database.ExecuteSqlRawAsync("""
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
            DROP TABLE IF EXISTS "Meetups";
            DROP TABLE IF EXISTS "Connections";
            """);
        var meetupColumns = await db.Database.SqlQueryRaw<string>("SELECT name AS Value FROM pragma_table_info('GroupMeetups')").ToListAsync();
        if (!meetupColumns.Contains("TimeZoneId"))
            await db.Database.ExecuteSqlRawAsync("ALTER TABLE GroupMeetups ADD COLUMN TimeZoneId TEXT NOT NULL DEFAULT 'UTC'");
        await transaction.CommitAsync();
    }
}