using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupService(IGroupRepository repository, IProfileRepository profiles)
{
    public async Task<GroupResponse[]> SearchAsync(int userId, string? search, string? hobby, double radius, string sort, bool mine = false)
    {
        var current = await profiles.GetProfileAsync(userId);
        var groups = await repository.GetGroupsAsync();
        var members = await repository.GetMembershipsAsync(groups.Select(group => group.Id));
        var owners = (await repository.GetProfilesAsync(groups.Select(group => group.OwnerId).Distinct())).ToDictionary(profile => profile.Id);
        var times = await repository.GetMeetupsAsync(groups.Select(group => group.Id));
        var results = groups.Select(group => Project(group, current, owners[group.OwnerId], members, times))
            .Where(group => mine ? group.MembershipStatus != "none" : group.Owner.Id != userId && group.Distance <= radius
                && (string.IsNullOrEmpty(hobby) || group.Hobby == hobby)
                && (string.IsNullOrWhiteSpace(search) || $"{group.Name} {group.Description} {group.Hobby} {group.Location}".Contains(search, StringComparison.OrdinalIgnoreCase)));
        return (sort == "distance" ? results.OrderBy(group => group.Distance)
            : results.OrderByDescending(group => current.Hobbies.Contains(group.Hobby)).ThenBy(group => group.Distance)).ToArray();
    }

    public async Task<GroupDetailResponse> GetAsync(int userId, int id)
    {
        var group = await RequireGroupAsync(id);
        var current = await profiles.GetProfileAsync(userId);
        var memberships = await repository.GetMembershipsAsync([id]);
        var people = (await repository.GetProfilesAsync(memberships.Select(member => member.ProfileId).Append(group.OwnerId))).ToDictionary(profile => profile.Id);
        var times = await repository.GetMeetupsAsync([id]);
        var response = Project(group, current, people[group.OwnerId], memberships, times);
        var isMember = response.MembershipStatus is "owner" or "member";
        return new GroupDetailResponse(response,
            isMember ? memberships.Where(member => member.Status == "member").Select(member => ProfileService.PublicProfile(people[member.ProfileId])).OrderBy(profile => profile.Name).ToArray() : [],
            group.OwnerId == userId ? memberships.Where(member => member.Status == "pending").OrderBy(member => member.RequestedAtUtc).Select(member => ProfileService.PublicProfile(people[member.ProfileId])).ToArray() : []);
    }

    public Task<IdResponse> CreateAsync(int userId, CreateGroupRequest request) => repository.InTransactionAsync(async () =>
    {
        Validate(request);
        if (request.TimeOptions.Count is < 1 or > 8 || request.TimeOptions.Any(time => time is null)
            || request.TimeOptions.Select(time => time.StartsAt).Distinct().Count() != request.TimeOptions.Count)
            throw new CommunityException(CommunityError.Invalid, "Add 1 to 8 different candidate meeting times.");
        foreach (var time in request.TimeOptions) ValidateTime(time);
        var weeklyTimes = request.TimeOptions.Select(time => new GroupMeetup { StartsAtUtc = time.StartsAt.UtcDateTime, TimeZoneId = time.TimeZoneId, DurationMinutes = time.DurationMinutes }).ToArray();
        if (weeklyTimes.Where((time, index) => weeklyTimes.Take(index).Any(other => WeeklySchedule.SameSlot(time, other))).Any())
            throw new CommunityException(CommunityError.Invalid, "Choose different weekly meeting times.");
        var group = new HobbyGroup { OwnerId = userId };
        Apply(group, request);
        repository.AddGroup(group);
        await repository.SaveChangesAsync();
        repository.AddMembership(new GroupMembership { GroupId = group.Id, ProfileId = userId, Status = "member" });
        foreach (var time in request.TimeOptions)
            repository.AddMeetup(new GroupMeetup { GroupId = group.Id, ProposedById = userId, StartsAtUtc = time.StartsAt.UtcDateTime, TimeZoneId = time.TimeZoneId, DurationMinutes = time.DurationMinutes, Notes = time.Notes.Trim() });
        await repository.SaveChangesAsync();
        return new IdResponse(group.Id);
    });

    public Task<IdResponse> UpdateAsync(int userId, int id, GroupRequest request) => repository.InTransactionAsync(async () =>
    {
        var group = await RequireOwnerAsync(userId, id);
        Validate(request);
        Apply(group, request);
        return new IdResponse(group.Id);
    });

    public async Task DeleteAsync(int userId, int id) => await repository.InTransactionAsync(async () =>
    {
        repository.RemoveGroup(await RequireOwnerAsync(userId, id));
        return true;
    });

    public Task<StatusResponse> JoinAsync(int userId, int id) => repository.InTransactionAsync(async () =>
    {
        var group = await RequireGroupAsync(id);
        if (group.OwnerId == userId) return new StatusResponse("owner");
        var membership = await repository.FindMembershipAsync(id, userId);
        if (membership is null) repository.AddMembership(new GroupMembership { GroupId = id, ProfileId = userId });
        return new StatusResponse(membership?.Status ?? "pending");
    });

    public Task<StatusResponse> DecideMembershipAsync(int userId, int id, int memberId, MembershipDecision request) => repository.InTransactionAsync(async () =>
    {
        await RequireOwnerAsync(userId, id);
        if (memberId == userId) throw new CommunityException(CommunityError.Invalid, "The owner is already a member.");
        var membership = await repository.FindMembershipAsync(id, memberId) ?? throw new CommunityException(CommunityError.NotFound);
        if (request.Action == "approve") membership.Status = "member";
        else if (request.Action == "decline" && membership.Status == "pending") repository.RemoveMembership(membership);
        else throw new CommunityException(CommunityError.Invalid, "Choose approve or decline for a pending request.");
        return new StatusResponse(request.Action == "approve" ? "member" : "declined");
    });

    public async Task RemoveMemberAsync(int userId, int id, int memberId) => await repository.InTransactionAsync(async () =>
    {
        var group = await RequireGroupAsync(id);
        if (group.OwnerId != userId && memberId != userId) throw new CommunityException(CommunityError.Forbidden);
        if (memberId == group.OwnerId) throw new CommunityException(CommunityError.Invalid, "The owner cannot leave. Delete the group instead.");
        var membership = await repository.FindMembershipAsync(id, memberId);
        if (membership is not null) repository.RemoveMembership(membership);
        var times = await repository.GetMeetupsAsync([id]);
        foreach (var time in times.Where(time => time.ProposedById == memberId && time.Status == "proposed"))
        {
            var tracked = (await repository.FindMeetupAsync(id, time.Id))!;
            tracked.Status = "cancelled";
            tracked.Revision++;
        }
        await repository.ClearMemberRsvpsAsync(id, memberId);
        return true;
    });

    internal async Task<HobbyGroup> RequireGroupAsync(int id) => await repository.FindGroupAsync(id) ?? throw new CommunityException(CommunityError.NotFound);

    internal async Task<HobbyGroup> RequireMemberAsync(int userId, int id)
    {
        var group = await RequireGroupAsync(id);
        if (group.OwnerId != userId && (await repository.FindMembershipAsync(id, userId))?.Status != "member")
            throw new CommunityException(CommunityError.Forbidden, "Only approved group members can access this.");
        return group;
    }

    internal async Task<HobbyGroup> RequireOwnerAsync(int userId, int id)
    {
        var group = await RequireGroupAsync(id);
        if (group.OwnerId != userId) throw new CommunityException(CommunityError.Forbidden, "Only the group owner can do this.");
        return group;
    }

    internal static void ValidateTime(TimeProposalRequest time)
    {
        if (time.StartsAt <= DateTimeOffset.UtcNow || time.StartsAt > DateTimeOffset.UtcNow.AddYears(1) || time.DurationMinutes is < 15 or > 480)
            throw new CommunityException(CommunityError.Invalid, "Choose a future time within one year and a duration of 15 to 480 minutes.");
        if (!TimeZoneInfo.TryFindSystemTimeZoneById(time.TimeZoneId, out _))
            throw new CommunityException(CommunityError.Invalid, "Choose a valid time zone for the weekly schedule.");
    }

    private static void Validate(GroupRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Location) || !HobbyCatalog.All.Contains(request.Hobby)
            || !double.IsFinite(request.Latitude) || !double.IsFinite(request.Longitude))
            throw new CommunityException(CommunityError.Invalid, "Enter a group name, meeting location, and a hobby from the catalog.");
    }

    private static void Apply(HobbyGroup group, GroupRequest request)
    {
        group.Name = request.Name.Trim(); group.Description = request.Description.Trim(); group.Hobby = request.Hobby;
        group.Location = request.Location.Trim(); group.Latitude = request.Latitude; group.Longitude = request.Longitude;
    }

    private static GroupResponse Project(HobbyGroup group, CommunityProfile current, CommunityProfile owner, List<GroupMembership> members, List<GroupMeetup> times)
    {
        var latitude = (group.Latitude - current.Latitude) * Math.PI / 180;
        var longitude = (group.Longitude - current.Longitude) * Math.PI / 180;
        var haversine = Math.Pow(Math.Sin(latitude / 2), 2) + Math.Cos(current.Latitude * Math.PI / 180) * Math.Cos(group.Latitude * Math.PI / 180) * Math.Pow(Math.Sin(longitude / 2), 2);
        var distance = Math.Round(6371 * 2 * Math.Asin(Math.Sqrt(Math.Clamp(haversine, 0, 1))), 1);
        return new GroupResponse(group.Id, group.Name, group.Description, group.Hobby, group.Location, group.Latitude, group.Longitude,
            ProfileService.PublicProfile(owner), members.Count(member => member.GroupId == group.Id && member.Status == "member"),
            group.OwnerId == current.Id ? "owner" : members.FirstOrDefault(member => member.GroupId == group.Id && member.ProfileId == current.Id)?.Status ?? "none", distance,
            times.Where(time => time.GroupId == group.Id && time.Status != "cancelled")
                .Select(time => new GroupTimeResponse(time.Id, WeeklySchedule.NextOccurrence(time), time.DurationMinutes, time.Status, time.TimeZoneId))
                .OrderBy(time => time.StartsAtUtc).Take(8).ToArray());
    }
}