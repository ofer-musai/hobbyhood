using BaseWebApp.Server.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Data;

public static class GroupSeed
{
    public static async Task InitializeAsync(CommunityDbContext db, bool development)
    {
        await GroupSchema.InitializeAsync(db);
        if (!development) return;
        var samples = new[]
        {
            ("Alex Morgan", "alex@hobbyhood.demo", "Hiking", "photo-1472099645785-5658abf4ff4e"),
            ("Sara Green", "sara@hobbyhood.demo", "Photography", ""),
            ("Tom Baker", "tom@hobbyhood.demo", "Cycling", ""),
            ("Maya Levi", "maya.levi@example.invalid", "Photography", "photo-1494790108377-be9c29b29330"),
            ("Daniel Cohen", "daniel.cohen@example.invalid", "Cycling", "photo-1500648767791-00dcc994a43e"),
            ("Ben Adler", "ben.adler@example.invalid", "Board games", "photo-1472099645785-5658abf4ff4e"),
            ("Shira Gold", "shira.gold@example.invalid", "Yoga", "photo-1517841905240-472988babdf9")
        };
        foreach (var (name, email, hobby, photo) in samples)
        {
            if (await db.Profiles.AnyAsync(profile => profile.Email == email)) continue;
            var profile = new CommunityProfile { Name = name, Email = email, Bio = "Good company and a little time outdoors.", Location = "Florentin, Tel Aviv",
                Latitude = 32.0567, Longitude = 34.77, Hobbies = [hobby, "Coffee"],
                Avatar = photo.Length == 0 ? "" : $"https://images.unsplash.com/{photo}?auto=format&fit=crop&w=160&h=160&q=80" };
            profile.PasswordHash = new PasswordHasher<CommunityProfile>().HashPassword(profile, email.EndsWith("@hobbyhood.demo") ? "Hobbyhood123!" : Guid.NewGuid().ToString("N"));
            db.Profiles.Add(profile);
        }
        await db.SaveChangesAsync();
        if (await db.Groups.AnyAsync()) return;
        var people = await db.Profiles.ToDictionaryAsync(profile => profile.Email);
        var groups = new[]
        {
            ("Saturday trail club", "Hiking", "Easy weekend walks, fresh air, and a coffee stop along the way.", "Park HaMesila entrance, Tel Aviv", 32.0597, 34.7668, "alex@hobbyhood.demo"),
            ("Golden hour photo walks", "Photography", "Street photography, good light, and a new perspective on familiar corners.", "Suzanne Dellal courtyard, Tel Aviv", 32.0604, 34.7655, "maya.levi@example.invalid"),
            ("Coffee around the corner", "Coffee", "A small neighborhood table for slow mornings and good conversation.", "Rothschild Boulevard 12, Tel Aviv", 32.0621, 34.7712, "alex@hobbyhood.demo"),
            ("Sunrise cycling crew", "Cycling", "Social rides at an easy pace. Bring your bike and a helmet.", "Tel Aviv Port carousel", 32.0964, 34.7732, "daniel.cohen@example.invalid"),
            ("Board games after work", "Board games", "New players welcome. Bring a favorite game or learn one of ours.", "Dizengoff Square, Tel Aviv", 32.0785, 34.7737, "ben.adler@example.invalid"),
            ("Yoga in the park", "Yoga", "An unhurried outdoor practice with neighbors of every experience level.", "Gan HaBanim, Ramat Gan", 32.0795, 34.8120, "shira.gold@example.invalid")
        };
        await using var transaction = await db.Database.BeginTransactionAsync();
        foreach (var (name, hobby, description, location, latitude, longitude, ownerEmail) in groups)
        {
            var owner = people[ownerEmail];
            var group = new HobbyGroup { Name = name, Hobby = hobby, Description = description, Location = location, Latitude = latitude, Longitude = longitude, OwnerId = owner.Id };
            db.Groups.Add(group);
            await db.SaveChangesAsync();
            db.Memberships.Add(new GroupMembership { GroupId = group.Id, ProfileId = owner.Id, Status = "member" });
            if (ownerEmail != "alex@hobbyhood.demo") db.Memberships.Add(new GroupMembership { GroupId = group.Id, ProfileId = people["alex@hobbyhood.demo"].Id, Status = "member" });
            if (hobby == "Hiking")
            {
                db.Memberships.Add(new GroupMembership { GroupId = group.Id, ProfileId = people["sara@hobbyhood.demo"].Id, Status = "member" });
                db.Memberships.Add(new GroupMembership { GroupId = group.Id, ProfileId = people["tom@hobbyhood.demo"].Id });
            }
            foreach (var days in new[] { 3, 5 }) db.GroupMeetups.Add(new GroupMeetup { GroupId = group.Id, ProposedById = owner.Id, StartsAtUtc = DateTime.UtcNow.Date.AddDays(days).AddHours(15), DurationMinutes = 90 });
            db.Messages.Add(new GroupMessage { GroupId = group.Id, AuthorId = owner.Id, Text = "Welcome, neighbors! Looking forward to meeting everyone." });
        }
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
    }
}