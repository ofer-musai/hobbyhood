namespace BaseWebApp.Server.Models;

public class CommunityProfile
{
    public int Id { get; set; }
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string Name { get; set; } = "";
    public string Bio { get; set; } = "";
    public string Location { get; set; } = "";
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public string Avatar { get; set; } = "";
    public List<string> Hobbies { get; set; } = [];
    public bool EmailConfirmed { get; set; }
    public string SecurityStamp { get; set; } = Guid.NewGuid().ToString("N");
    public int AccessFailedCount { get; set; }
    public DateTimeOffset? LockoutEnd { get; set; }
    public bool IsSuspended { get; set; }
    public bool IsAdministrator { get; set; }
}
