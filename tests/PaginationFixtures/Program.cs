using System.Text.Json;
using Microsoft.Data.Sqlite;

var fixture = JsonSerializer.Deserialize<JsonElement>(Console.In.ReadToEnd());
using var db = new SqliteConnection(new SqliteConnectionStringBuilder { DataSource = fixture[0].GetString() }.ToString());
db.Open();
using var transaction = db.BeginTransaction();
var owner = fixture[1].GetInt32();
var other = fixture[2].GetInt32();
var columns = new List<string>();
using (var schema = db.CreateCommand())
{
    schema.Transaction = transaction;
    schema.CommandText = "PRAGMA table_info(Profiles)";
    using var reader = schema.ExecuteReader();
    while (reader.Read()) columns.Add(reader.GetString(1));
}
void Execute(string sql)
{
    using var command = db.CreateCommand();
    command.Transaction = transaction;
    command.CommandText = sql;
    command.Parameters.AddWithValue("$owner", owner);
    command.Parameters.AddWithValue("$other", other);
    command.ExecuteNonQuery();
}
Execute("""
    INSERT INTO Groups (Id, OwnerId, Name, Description, Hobby, Location, Latitude, Longitude, CreatedAtUtc)
    VALUES (9000, $owner, 'Roster fixture', '', 'Coffee', 'Park', 32.0621, 34.7712, '2026-10-20T08:00:00Z');
    WITH RECURSIVE n(i) AS (VALUES(0) UNION ALL SELECT i + 1 FROM n WHERE i < 129)
    INSERT INTO Groups (Id, OwnerId, Name, Description, Hobby, Location, Latitude, Longitude, CreatedAtUtc)
    SELECT 10000 + i, $other, 'Paged fixture ' || i, '', 'Coffee', 'Park', 32.0621, 34.7712, '2026-10-20T08:00:00Z' FROM n;
    INSERT INTO Memberships (GroupId, ProfileId, Status, RequestedAtUtc)
    SELECT Id, OwnerId, 'member', '2026-10-20T08:00:00Z' FROM Groups WHERE Id >= 9000;
    INSERT INTO Memberships (GroupId, ProfileId, Status, RequestedAtUtc)
    SELECT Id, $owner, 'pending', '2026-10-20T08:00:00Z' FROM Groups WHERE Id >= 10000 AND Id < 10100;
    """);
var selections = columns.Select(column => column switch
{
    "Id" => "10000 + i",
    "Email" => "'fixture' || i || '@example.test'",
    "Name" => "'Member ' || i",
    _ => $"p.\"{column}\""
});
Execute($"""
    WITH RECURSIVE n(i) AS (VALUES(0) UNION ALL SELECT i + 1 FROM n WHERE i < 241)
    INSERT INTO Profiles ({string.Join(",", columns.Select(column => $"\"{column}\""))})
    SELECT {string.Join(",", selections)} FROM n CROSS JOIN Profiles p WHERE p.Id = $other;
    INSERT INTO Memberships (GroupId, ProfileId, Status, RequestedAtUtc)
    SELECT 9000, Id, CASE WHEN Id < 10121 THEN 'member' ELSE 'pending' END, '2026-10-20T08:00:00Z'
    FROM Profiles WHERE Id >= 10000;
    WITH RECURSIVE n(i) AS (VALUES(0) UNION ALL SELECT i + 1 FROM n WHERE i < 224)
    INSERT INTO GroupMeetups (GroupId, ProposedById, StartsAtUtc, DurationMinutes, Notes, Status, Revision, TimeZoneId)
    SELECT 9000, $owner, '2026-10-20T08:00:00Z', 60, '', CASE WHEN i < 100 THEN 'proposed' ELSE 'cancelled' END, 1, 'UTC' FROM n;
    WITH RECURSIVE n(i) AS (VALUES(0) UNION ALL SELECT i + 1 FROM n WHERE i < 9999)
    INSERT INTO Messages (GroupId, AuthorId, Text, CreatedAtUtc)
    SELECT 9000, $owner, 'Retained history ' || i, '2026-10-20T08:00:00Z' FROM n;
    """);
transaction.Commit();
