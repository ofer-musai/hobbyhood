using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.InfrastructureServices;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupService(IGroupRepository repository, IProfileRepository profiles, GroupAccess access, TimeProvider clock)
{
    public async Task<BoundedPage<GroupResponse>> SearchAsync(int userId, string? search, string? hobby, double radius, string sort, GroupPageQuery page, CancellationToken cancellationToken = default)
    {
        var viewer = await profiles.GetProfileAsync(userId);
        if (sort is not ("recommended" or "distance") || search?.Length > 200 || hobby?.Length > 40 || !double.IsFinite(radius) || radius is < 1 or > 100)
            throw new CommunityException(CommunityError.Invalid, "Choose a valid sort, search (up to 200 characters), hobby, and radius (1–100 km).");
        var rows = await repository.GetGroupPageAsync(viewer, false, search, hobby, radius, sort, page.GetOffset(), page.PageSize + 1, cancellationToken);
        return new(await ProjectAsync(rows.Take(page.PageSize).ToList(), viewer), rows.Count > page.PageSize);
    }

    public async Task<BoundedPage<GroupResponse>> MineAsync(int userId, GroupPageQuery page, CancellationToken cancellationToken = default)
    {
        var viewer = await profiles.GetProfileAsync(userId);
        var rows = await repository.GetGroupPageAsync(viewer, true, null, null, 100, "recommended", page.GetOffset(), page.PageSize + 1, cancellationToken);
        return new(await ProjectAsync(rows.Take(page.PageSize).ToList(), viewer), rows.Count > page.PageSize);
    }

    public async Task<BoundedPage<GroupDetailResponse>> GetAsync(int userId, int id, GroupPageQuery page, CancellationToken cancellationToken = default)
    {
        var group = await access.RequireGroupAsync(id, cancellationToken);
        var viewer = await profiles.GetProfileAsync(userId);
        var summary = await repository.GetGroupSummaryAsync(group, userId, cancellationToken);
        var response = (await ProjectAsync([summary], viewer)).Single();
        var isMember = response.MembershipStatus is GroupRole.Owner or GroupRole.Member;
        var members = isMember ? await repository.GetRosterPageAsync(id, MembershipStatus.Member, page.GetOffset(), page.PageSize + 1, cancellationToken) : [];
        var requests = group.OwnerId == userId ? await repository.GetRosterPageAsync(id, MembershipStatus.Pending, page.GetOffset(), page.PageSize + 1, cancellationToken) : [];
        var people = (await profiles.GetProfilesAsync(members.Take(page.PageSize).Concat(requests.Take(page.PageSize)).Select(member => member.ProfileId))).ToDictionary(profile => profile.Id);
        return new([new GroupDetailResponse(response,
            members.Take(page.PageSize).Select(member => people[member.ProfileId].ToPublicProfile()).ToArray(),
            requests.Take(page.PageSize).Select(member => people[member.ProfileId].ToPublicProfile()).ToArray())],
            members.Count > page.PageSize || requests.Count > page.PageSize);
    }

    public Task<IdResponse> CreateAsync(int userId, CreateGroupRequest request, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        Validate(request);
        if (await repository.CountOwnedGroupsAsync(userId, cancellationToken) >= 50)
            throw new CommunityException(CommunityError.Conflict, "You can own at most 50 groups. Delete a group before creating another.");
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
        await repository.SaveChangesAsync(cancellationToken);
        repository.AddMembership(new GroupMembership { GroupId = group.Id, ProfileId = userId, Status = MembershipStatus.Member });
        foreach (var meetup in meetups)
        {
            meetup.GroupId = group.Id;
            repository.AddMeetup(meetup);
        }
        await repository.SaveChangesAsync(cancellationToken);
        return new IdResponse(group.Id);
    }, cancellationToken);

    public Task<IdResponse> UpdateAsync(int userId, int id, GroupRequest request, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireOwnerAsync(userId, id, cancellationToken);
        Validate(request);
        Apply(group, request);
        return new IdResponse(group.Id);
    }, cancellationToken);

    public async Task DeleteAsync(int userId, int id, CancellationToken cancellationToken = default) => await repository.InTransactionAsync(async () =>
    {
        repository.RemoveGroup(await access.RequireOwnerAsync(userId, id, cancellationToken));
        return true;
    }, cancellationToken);

    public Task<StatusResponse> JoinAsync(int userId, int id, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireGroupAsync(id, cancellationToken);
        if (group.OwnerId == userId) return new StatusResponse(EnumNames.ToName(GroupRole.Owner));
        var membership = await repository.FindMembershipAsync(id, userId, cancellationToken);
        if (membership is null)
        {
            if (await repository.CountPendingJoinsAsync(userId, cancellationToken) >= 100)
                throw new CommunityException(CommunityError.Conflict, "You can have at most 100 pending join requests. Withdraw a request before joining another group.");
            repository.AddMembership(new GroupMembership { GroupId = id, ProfileId = userId });
        }
        return new StatusResponse(EnumNames.ToName(membership?.Status ?? MembershipStatus.Pending));
    }, cancellationToken);

    public Task<StatusResponse> DecideMembershipAsync(int userId, int id, int memberId, MembershipDecision request, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        await access.RequireOwnerAsync(userId, id, cancellationToken);
        if (memberId == userId) throw new CommunityException(CommunityError.Invalid, "The owner is already a member.");
        var membership = await repository.FindMembershipAsync(id, memberId, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        if (request.Action == MembershipAction.Approve)
        {
            membership.Status = MembershipStatus.Member;
            return new StatusResponse(EnumNames.ToName(MembershipStatus.Member));
        }
        if (request.Action != MembershipAction.Decline || membership.Status != MembershipStatus.Pending)
            throw new CommunityException(CommunityError.Invalid, "Choose approve or decline for a pending request.");
        repository.RemoveMembership(membership);
        return new StatusResponse("declined");
    }, cancellationToken);

    public async Task RemoveMemberAsync(int userId, int id, int memberId, CancellationToken cancellationToken = default) => await repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireGroupAsync(id, cancellationToken);
        if (group.OwnerId != userId && memberId != userId) throw new CommunityException(CommunityError.Forbidden);
        if (memberId == group.OwnerId) throw new CommunityException(CommunityError.Invalid, "The owner cannot leave. Delete the group instead.");
        var membership = await repository.FindMembershipAsync(id, memberId, cancellationToken);
        if (membership is not null) repository.RemoveMembership(membership);
        foreach (var proposal in await repository.GetOpenProposalsAsync(id, memberId, cancellationToken))
        {
            proposal.Status = MeetupStatus.Cancelled;
            proposal.Revision++;
        }
        await repository.ClearMemberRsvpsAsync(id, memberId, cancellationToken);
        return true;
    }, cancellationToken);

    private async Task<GroupResponse[]> ProjectAsync(List<GroupSummary> rows, CommunityProfile viewer)
    {
        var owners = (await profiles.GetProfilesAsync(rows.Select(row => row.Group.OwnerId).Distinct())).ToDictionary(profile => profile.Id);
        var now = clock.GetUtcNow().UtcDateTime;
        return rows.Select(row => Project(row, viewer, owners[row.Group.OwnerId], now)).ToArray();
    }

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

    private static GroupResponse Project(GroupSummary summary, CommunityProfile viewer, CommunityProfile owner, DateTime nowUtc)
    {
        var group = summary.Group;
        var role = group.OwnerId == viewer.Id ? GroupRole.Owner : summary.Membership switch
        {
            MembershipStatus.Member => GroupRole.Member,
            MembershipStatus.Pending => GroupRole.Pending,
            _ => GroupRole.None
        };
        return new GroupResponse(group.Id, group.Name, group.Description, group.Hobby, group.Location, group.Latitude, group.Longitude,
            owner.ToPublicProfile(), summary.MemberCount, role,
            Math.Round(Geo.DistanceKm(viewer.Latitude, viewer.Longitude, group.Latitude, group.Longitude), 1),
            summary.Times.Where(time => time.Status != MeetupStatus.Cancelled)
                .Select(time => new GroupTimeResponse(time.Id, WeeklySchedule.NextOccurrence(time, nowUtc), time.DurationMinutes, time.Status, time.TimeZoneId))
                .OrderBy(time => time.StartsAtUtc).Take(8).ToArray());
    }
}