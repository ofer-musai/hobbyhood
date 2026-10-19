using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Infrastructure;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupService(IGroupRepository repository, IProfileRepository profiles, GroupAccess access, TimeProvider clock)
{
    public async Task<GroupResponse[]> SearchAsync(int userId, string? search, string? hobby, double radius, string sort)
    {
        var viewer = await profiles.GetProfileAsync(userId);
        // Distances are rounded to 0.1 km before the radius check, so the box is widened by half a step.
        var candidates = await repository.FindGroupsAsync(userId, hobby, Geo.Bounds(viewer.Latitude, viewer.Longitude, radius + 0.05));
        var results = (await ProjectAsync(candidates, viewer)).Where(group => group.Distance <= radius
            && (string.IsNullOrWhiteSpace(search) || $"{group.Name} {group.Description} {group.Hobby} {group.Location}".Contains(search, StringComparison.OrdinalIgnoreCase)));
        return (sort == "distance" ? results.OrderBy(group => group.Distance) : Recommended(results, viewer)).ToArray();
    }

    public async Task<GroupResponse[]> MineAsync(int userId)
    {
        var viewer = await profiles.GetProfileAsync(userId);
        return Recommended(await ProjectAsync(await repository.GetGroupsForProfileAsync(userId), viewer), viewer).ToArray();
    }

    public async Task<GroupDetailResponse> GetAsync(int userId, int id)
    {
        var group = await access.RequireGroupAsync(id);
        var viewer = await profiles.GetProfileAsync(userId);
        var memberships = await repository.GetMembershipsAsync([id]);
        var people = (await profiles.GetProfilesAsync(memberships.Select(member => member.ProfileId).Append(group.OwnerId))).ToDictionary(profile => profile.Id);
        var meetups = await repository.GetMeetupsAsync([id]);
        var response = Project(group, viewer, people[group.OwnerId], memberships, meetups, clock.GetUtcNow().UtcDateTime);
        var isMember = response.MembershipStatus is GroupRole.Owner or GroupRole.Member;
        return new GroupDetailResponse(response,
            isMember ? memberships.Where(member => member.Status == MembershipStatus.Member).Select(member => people[member.ProfileId].ToPublicProfile()).OrderBy(profile => profile.Name).ToArray() : [],
            group.OwnerId == userId ? memberships.Where(member => member.Status == MembershipStatus.Pending).OrderBy(member => member.RequestedAtUtc).Select(member => people[member.ProfileId].ToPublicProfile()).ToArray() : []);
    }

    public Task<IdResponse> CreateAsync(int userId, CreateGroupRequest request) => repository.InTransactionAsync(async () =>
    {
        Validate(request);
        if (request.TimeOptions.Count is < 1 or > 8 || request.TimeOptions.Any(time => time is null)
            || request.TimeOptions.Select(time => time.StartsAt).Distinct().Count() != request.TimeOptions.Count)
            throw new CommunityException(CommunityError.Invalid, "Add 1 to 8 different candidate meeting times.");
        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var time in request.TimeOptions) MeetupTimes.Validate(time, now);
        var meetups = request.TimeOptions.Select(time => MeetupTimes.ToMeetup(time, 0, userId)).ToArray();
        if (meetups.Where((time, index) => meetups.Take(index).Any(other => WeeklySchedule.SameSlot(time, other))).Any())
            throw new CommunityException(CommunityError.Invalid, "Choose different weekly meeting times.");
        var group = new HobbyGroup { OwnerId = userId };
        Apply(group, request);
        repository.AddGroup(group);
        await repository.SaveChangesAsync();
        repository.AddMembership(new GroupMembership { GroupId = group.Id, ProfileId = userId, Status = MembershipStatus.Member });
        foreach (var meetup in meetups)
        {
            meetup.GroupId = group.Id;
            repository.AddMeetup(meetup);
        }
        await repository.SaveChangesAsync();
        return new IdResponse(group.Id);
    });

    public Task<IdResponse> UpdateAsync(int userId, int id, GroupRequest request) => repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireOwnerAsync(userId, id);
        Validate(request);
        Apply(group, request);
        return new IdResponse(group.Id);
    });

    public async Task DeleteAsync(int userId, int id) => await repository.InTransactionAsync(async () =>
    {
        repository.RemoveGroup(await access.RequireOwnerAsync(userId, id));
        return true;
    });

    public Task<StatusResponse> JoinAsync(int userId, int id) => repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireGroupAsync(id);
        if (group.OwnerId == userId) return new StatusResponse(EnumNames.ToName(GroupRole.Owner));
        var membership = await repository.FindMembershipAsync(id, userId);
        if (membership is null) repository.AddMembership(new GroupMembership { GroupId = id, ProfileId = userId });
        return new StatusResponse(EnumNames.ToName(membership?.Status ?? MembershipStatus.Pending));
    });

    public Task<StatusResponse> DecideMembershipAsync(int userId, int id, int memberId, MembershipDecision request) => repository.InTransactionAsync(async () =>
    {
        await access.RequireOwnerAsync(userId, id);
        if (memberId == userId) throw new CommunityException(CommunityError.Invalid, "The owner is already a member.");
        var membership = await repository.FindMembershipAsync(id, memberId) ?? throw new CommunityException(CommunityError.NotFound);
        if (request.Action == MembershipAction.Approve)
        {
            membership.Status = MembershipStatus.Member;
            return new StatusResponse(EnumNames.ToName(MembershipStatus.Member));
        }
        if (request.Action != MembershipAction.Decline || membership.Status != MembershipStatus.Pending)
            throw new CommunityException(CommunityError.Invalid, "Choose approve or decline for a pending request.");
        repository.RemoveMembership(membership);
        return new StatusResponse("declined");
    });

    public async Task RemoveMemberAsync(int userId, int id, int memberId) => await repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireGroupAsync(id);
        if (group.OwnerId != userId && memberId != userId) throw new CommunityException(CommunityError.Forbidden);
        if (memberId == group.OwnerId) throw new CommunityException(CommunityError.Invalid, "The owner cannot leave. Delete the group instead.");
        var membership = await repository.FindMembershipAsync(id, memberId);
        if (membership is not null) repository.RemoveMembership(membership);
        foreach (var proposal in await repository.GetOpenProposalsAsync(id, memberId))
        {
            proposal.Status = MeetupStatus.Cancelled;
            proposal.Revision++;
        }
        await repository.ClearMemberRsvpsAsync(id, memberId);
        return true;
    });

    private async Task<IEnumerable<GroupResponse>> ProjectAsync(List<HobbyGroup> groups, CommunityProfile viewer)
    {
        var ids = groups.Select(group => group.Id).ToArray();
        var memberships = (await repository.GetMembershipsAsync(ids)).ToLookup(member => member.GroupId);
        var meetups = (await repository.GetMeetupsAsync(ids)).ToLookup(meetup => meetup.GroupId);
        var owners = (await profiles.GetProfilesAsync(groups.Select(group => group.OwnerId).Distinct())).ToDictionary(profile => profile.Id);
        var now = clock.GetUtcNow().UtcDateTime;
        return groups.Select(group => Project(group, viewer, owners[group.OwnerId], memberships[group.Id], meetups[group.Id], now));
    }

    private static IOrderedEnumerable<GroupResponse> Recommended(IEnumerable<GroupResponse> groups, CommunityProfile viewer) =>
        groups.OrderByDescending(group => viewer.Hobbies.Contains(group.Hobby)).ThenBy(group => group.Distance);

    private static void Validate(GroupRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Location) || !HobbyCatalog.All.Contains(request.Hobby))
            throw new CommunityException(CommunityError.Invalid, "Enter a group name, meeting location, and a hobby from the catalog.");
    }

    private static void Apply(HobbyGroup group, GroupRequest request)
    {
        group.Name = request.Name.Trim(); group.Description = request.Description.Trim(); group.Hobby = request.Hobby;
        group.Location = request.Location.Trim(); group.Latitude = request.Latitude; group.Longitude = request.Longitude;
    }

    private static GroupResponse Project(HobbyGroup group, CommunityProfile viewer, CommunityProfile owner, IEnumerable<GroupMembership> memberships, IEnumerable<GroupMeetup> meetups, DateTime nowUtc)
    {
        var role = group.OwnerId == viewer.Id ? GroupRole.Owner : memberships.FirstOrDefault(member => member.ProfileId == viewer.Id)?.Status switch
        {
            MembershipStatus.Member => GroupRole.Member,
            MembershipStatus.Pending => GroupRole.Pending,
            _ => GroupRole.None
        };
        return new GroupResponse(group.Id, group.Name, group.Description, group.Hobby, group.Location, group.Latitude, group.Longitude,
            owner.ToPublicProfile(), memberships.Count(member => member.Status == MembershipStatus.Member), role,
            Math.Round(Geo.DistanceKm(viewer.Latitude, viewer.Longitude, group.Latitude, group.Longitude), 1),
            meetups.Where(time => time.Status != MeetupStatus.Cancelled)
                .Select(time => new GroupTimeResponse(time.Id, WeeklySchedule.NextOccurrence(time, nowUtc), time.DurationMinutes, time.Status, time.TimeZoneId))
                .OrderBy(time => time.StartsAtUtc).Take(8).ToArray());
    }
}