namespace BaseWebApp.Server.Models;

public enum MembershipStatus { Pending, Member }

public enum MeetupStatus { Proposed, Confirmed, Cancelled }

public class HobbyGroup
{
    public int Id { get; set; }
    public int OwnerId { get; set; }
    public string Name { get; set; } = "";
    public string Description { get; set; } = "";
    public string Hobby { get; set; } = "";
    public string Location { get; set; } = "";
    public double Latitude { get; set; }
    public double Longitude { get; set; }
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}

public class GroupMembership
{
    public int Id { get; set; }
    public int GroupId { get; set; }
    public int ProfileId { get; set; }
    public MembershipStatus Status { get; set; } = MembershipStatus.Pending;
    public DateTime RequestedAtUtc { get; set; } = DateTime.UtcNow;
}

public class GroupMeetup
{
    public int Id { get; set; }
    public int GroupId { get; set; }
    public int ProposedById { get; set; }
    public DateTime StartsAtUtc { get; set; }
    public string TimeZoneId { get; set; } = "UTC";
    public int DurationMinutes { get; set; } = 60;
    public string Notes { get; set; } = "";
    public MeetupStatus Status { get; set; } = MeetupStatus.Proposed;
    public int Revision { get; set; } = 1;
}

public class GroupRsvp
{
    public int Id { get; set; }
    public int MeetupId { get; set; }
    public int ProfileId { get; set; }
}

public class GroupMessage
{
    public int Id { get; set; }
    public int GroupId { get; set; }
    public int AuthorId { get; set; }
    public string Text { get; set; } = "";
    public DateTime CreatedAtUtc { get; set; } = DateTime.UtcNow;
}