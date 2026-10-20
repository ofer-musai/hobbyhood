using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Contracts;

public record PublicProfileResponse(int Id, string Name, string Bio, string Location, string Avatar, List<string> Hobbies);
public record OwnProfileResponse(int Id, string Name, string Email, string Bio, string Location, string Avatar, List<string> Hobbies, double Latitude, double Longitude, bool IsAdministrator = false);
public record StatusResponse(string Status);
public record IdResponse(int Id);
public record AccountExportResponse(
    OwnProfileResponse Profile,
    IReadOnlyList<HobbyGroup> Groups,
    IReadOnlyList<GroupMembership> Memberships,
    IReadOnlyList<GroupMeetup> Proposals,
    IReadOnlyList<GroupRsvp> Rsvps,
    IReadOnlyList<GroupMessage> Messages,
    IReadOnlyList<ModerationReport> Reports);