using System.ComponentModel.DataAnnotations;
using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Contracts;

public enum MembershipAction { Approve, Decline }

public enum MeetupAction { Confirm, Cancel }

public enum GroupRole { None, Pending, Member, Owner }

public class GroupRequest
{
    [Required, MaxLength(100)] public string Name { get; set; } = "";
    [MaxLength(1500)] public string Description { get; set; } = "";
    [Required, MaxLength(40)] public string Hobby { get; set; } = "";
    [Required, MaxLength(160)] public string Location { get; set; } = "";
    [Range(-90d, 90d)] public double Latitude { get; set; }
    [Range(-180d, 180d)] public double Longitude { get; set; }
}

public class CreateGroupRequest : GroupRequest
{
    [Required, MinLength(1), MaxLength(8)] public List<TimeProposalRequest> TimeOptions { get; set; } = [];
}

public class TimeProposalRequest
{
    public DateTimeOffset StartsAt { get; set; }
    [Required, MaxLength(100)] public string TimeZoneId { get; set; } = "UTC";
    [Range(15, 480)] public int DurationMinutes { get; set; } = 60;
    [MaxLength(500)] public string Notes { get; set; } = "";
}

public class MembershipDecision
{
    [Required] public MembershipAction? Action { get; set; }
}

public class GroupMeetupDecision
{
    [Required] public MeetupAction? Action { get; set; }
    [Range(1, int.MaxValue)] public int Revision { get; set; }
}

public class RsvpRequest
{
    public bool Going { get; set; }
}

public class MessageRequest
{
    [Required, MaxLength(2000)] public string Text { get; set; } = "";
}

public record GroupTimeResponse(int Id, DateTime StartsAtUtc, int DurationMinutes, MeetupStatus Status, string TimeZoneId = "UTC");
public record GroupResponse(int Id, string Name, string Description, string Hobby, string Location, double Latitude, double Longitude,
    PublicProfileResponse Owner, int MemberCount, GroupRole MembershipStatus, double Distance, GroupTimeResponse[] TimeOptions);
public record GroupDetailResponse(GroupResponse Group, PublicProfileResponse[] Members, PublicProfileResponse[] Requests);
public record GroupMeetupResponse(int Id, PublicProfileResponse ProposedBy, DateTime StartsAtUtc, int DurationMinutes, string Notes,
    MeetupStatus Status, int Revision, int GoingCount, bool IsGoing, string TimeZoneId = "UTC");
public record MessageResponse(int Id, PublicProfileResponse Author, string Text, DateTime CreatedAtUtc);
public record MessagePageResponse(MessageResponse[] Messages, bool HasMore);

public sealed class GroupPageQuery
{
    [Range(1, 21474836)] public int Page { get; set; } = 1;
    [Range(1, 100)] public int PageSize { get; set; } = 100;
    public int GetOffset() => checked((Page - 1) * PageSize);
}

public record BoundedPage<T>(T[] Items, bool HasMore);
public record GroupSummary(HobbyGroup Group, int MemberCount, MembershipStatus? Membership, GroupMeetup[] Times);
public record RsvpSummary(int MeetupId, int GoingCount, bool IsGoing);