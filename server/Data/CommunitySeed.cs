using BaseWebApp.Server.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Data;

public static class CommunitySeed
{
    public static readonly string[] Hobbies = ["Hiking", "Photography", "Coffee", "Cycling", "Running", "Yoga", "Cooking", "Music", "Art", "Board games", "Surfing", "Reading"];

    public static async Task Initialize(CommunityDbContext db, bool seedDemo)
    {
        await db.Database.EnsureCreatedAsync();
        await db.InitializeMeetups();
        if (!seedDemo || await db.Profiles.AnyAsync()) return;

        var people = new[]
        {
            ("Alex Morgan", "Florentin, Tel Aviv", 32.0567, 34.7700, "Weekend trails, film cameras, and a very good flat white. Always up for a little adventure.", "photo-1472099645785-5658abf4ff4e", new[] { "Hiking", "Photography", "Coffee", "Cycling" }),
            ("Maya Levi", "Neve Tzedek, Tel Aviv", 32.0618, 34.7657, "Finding the best light and the quietest trails. Let's trade favorite photo spots over coffee.", "photo-1494790108377-be9c29b29330", new[] { "Photography", "Hiking", "Coffee", "Art" }),
            ("Daniel Cohen", "Lev HaIr, Tel Aviv", 32.0672, 34.7740, "Early rides, long espresso stops. Usually planning my next route out of the city.", "photo-1500648767791-00dcc994a43e", new[] { "Cycling", "Coffee", "Hiking" }),
            ("Noa Shapiro", "Kerem HaTeimanim, Tel Aviv", 32.0686, 34.7684, "A camera in my bag and sand in my shoes. Looking for a weekend hiking buddy.", "photo-1534528741775-53994a69daeb", new[] { "Photography", "Hiking", "Surfing" }),
            ("Ethan Rosen", "Jaffa, Tel Aviv", 32.0502, 34.7542, "Home cook, vinyl collector, and enthusiastic beginner behind the camera.", "photo-1506794778202-cad84cf45f1d", new[] { "Cooking", "Music", "Photography", "Coffee" }),
            ("Lior Ben David", "Rothschild, Tel Aviv", 32.0650, 34.7793, "The best conversations happen on a walk. Joining for sunrise runs and Sunday coffee.", "photo-1517841905240-472988babdf9", new[] { "Running", "Coffee", "Hiking", "Yoga" }),
            ("Adam Weiss", "Old North, Tel Aviv", 32.0870, 34.7780, "Two wheels, a tent, and no particular rush. Let's get outside this weekend.", "photo-1519085360753-af0119f7cbe7", new[] { "Cycling", "Hiking", "Board games" }),
            ("Tamar Katz", "Dizengoff, Tel Aviv", 32.0790, 34.7730, "Bookshop regular. I love street photography, small galleries, and big cups of coffee.", "photo-1524504388940-b1c1722653e1", new[] { "Reading", "Art", "Photography", "Coffee" }),
            ("Omer Avni", "Bat Yam", 32.0240, 34.7503, "Sunrise surf sessions and sunset playlists. Looking for people to share both with.", "photo-1506794778202-cad84cf45f1d", new[] { "Surfing", "Music", "Coffee" }),
            ("Shira Gold", "Ramat Gan", 32.0820, 34.8130, "Yoga in the park, cooking for friends, and trying every hiking trail on my list.", "photo-1517841905240-472988babdf9", new[] { "Yoga", "Cooking", "Hiking" }),
            ("Ben Adler", "Givatayim", 32.0710, 34.8120, "Board game nights and cycling mornings. Happy to teach you my favorite games.", "photo-1472099645785-5658abf4ff4e", new[] { "Board games", "Cycling", "Coffee" }),
            ("Yael Bar", "Herzliya", 32.1630, 34.8220, "Coastal walks and analog photography. There's always room for another friend.", "photo-1494790108377-be9c29b29330", new[] { "Photography", "Hiking", "Reading" })
        };
        var hasher = new PasswordHasher<CommunityProfile>();
        foreach (var (name, location, latitude, longitude, bio, photo, hobbies) in people)
        {
            var profile = new CommunityProfile
            {
                Name = name, Email = name == "Alex Morgan" ? "alex@hobbyhood.demo" : $"{name.Replace(" ", ".").ToLowerInvariant()}@example.invalid",
                Location = location, Latitude = latitude, Longitude = longitude, Bio = bio,
                Avatar = $"https://images.unsplash.com/{photo}?auto=format&fit=crop&w=160&h=160&q=80", Hobbies = hobbies.ToList()
            };
            profile.PasswordHash = hasher.HashPassword(profile, name == "Alex Morgan" ? "Hobbyhood123!" : Guid.NewGuid().ToString("N"));
            db.Profiles.Add(profile);
        }
        await db.SaveChangesAsync();
    }
}