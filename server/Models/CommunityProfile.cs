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
}

public class CommunityConnection
{
    public int Id { get; set; }
    public int SenderId { get; set; }
    public int RecipientId { get; set; }
    public string Status { get; set; } = "pending";
}

public class CommunityMeetup
{
    public int Id { get; set; }
    public int OrganizerId { get; set; }
    public int PartnerId { get; set; }
    public int ProposedById { get; set; }
    public string Hobby { get; set; } = "";
    public string Place { get; set; } = "";
    public string Notes { get; set; } = "";
    public DateTime StartsAtUtc { get; set; }
    public int DurationMinutes { get; set; }
    public string Status { get; set; } = "pending";
    public int Revision { get; set; } = 1;
}