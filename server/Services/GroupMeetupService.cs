using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.InfrastructureServices;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupMeetupService(IGroupRepository repository, IProfileRepository profiles, GroupAccess access, TimeProvider clock)
{
    public async Task<BoundedPage<GroupMeetupResponse>> GetAsync(int userId, int groupId, GroupPageQuery page, CancellationToken cancellationToken = default)
    {
        await access.RequireMemberAsync(userId, groupId, cancellationToken);
        var rows = await repository.GetMeetupPageAsync(groupId, page.GetOffset(), page.PageSize + 1, cancellationToken: cancellationToken);
        var times = rows.Take(page.PageSize).ToArray();
        var people = (await profiles.GetProfilesAsync(times.Select(time => time.ProposedById).Distinct())).ToDictionary(profile => profile.Id);
        var rsvps = (await repository.GetRsvpSummariesAsync(times.Select(time => time.Id).ToArray(), userId, cancellationToken)).ToDictionary(rsvp => rsvp.MeetupId);
        var now = clock.GetUtcNow().UtcDateTime;
        return new(times.Select(time => new GroupMeetupResponse(time.Id, people[time.ProposedById].ToPublicProfile(), WeeklySchedule.NextOccurrence(time, now),
            time.DurationMinutes, time.Notes, time.Status, time.Revision, rsvps.GetValueOrDefault(time.Id)?.GoingCount ?? 0,
            rsvps.GetValueOrDefault(time.Id)?.IsGoing ?? false, time.TimeZoneId)).ToArray(), rows.Count > page.PageSize);
    }

    public Task<IdResponse> ProposeAsync(int userId, int groupId, TimeProposalRequest request, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        await access.RequireMemberAsync(userId, groupId, cancellationToken);
        MeetupTimes.Validate(request, clock.GetUtcNow().UtcDateTime);
        var times = await repository.GetMeetupPageAsync(groupId, 0, 101, true, cancellationToken);
        if (times.Count >= 100)
            throw new CommunityException(CommunityError.Conflict, "This group has 100 active weekly times. Cancel a time before proposing another.");
        var meetup = MeetupTimes.ToMeetup(request, groupId, userId);
        if (times.Any(time => time.Status != MeetupStatus.Cancelled && WeeklySchedule.SameSlot(time, meetup)))
            throw new CommunityException(CommunityError.Conflict, "This weekly time is already proposed. Mark your availability instead.");
        repository.AddMeetup(meetup);
        await repository.SaveChangesAsync(cancellationToken);
        repository.AddRsvp(new GroupRsvp { MeetupId = meetup.Id, ProfileId = userId });
        return new IdResponse(meetup.Id);
    }, cancellationToken);

    public Task<StatusResponse> DecideAsync(int userId, int groupId, int id, GroupMeetupDecision request, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireMemberAsync(userId, groupId, cancellationToken);
        var time = await repository.FindMeetupAsync(groupId, id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        if (time.Revision != request.Revision || time.Status == MeetupStatus.Cancelled)
            throw new CommunityException(CommunityError.Conflict, "This weekly time changed or is no longer available. Refresh the group.");
        if (request.Action == MeetupAction.Confirm)
        {
            if (group.OwnerId != userId) throw new CommunityException(CommunityError.Forbidden, "Only the owner can confirm a meeting.");
            if (time.Status != MeetupStatus.Proposed) throw new CommunityException(CommunityError.Conflict, "This meeting is already confirmed.");
            var times = await repository.GetMeetupPageAsync(groupId, 0, 100, true, cancellationToken);
            var now = clock.GetUtcNow().UtcDateTime;
            if (times.Any(other => other.Id != id && other.Status == MeetupStatus.Confirmed && WeeklySchedule.Overlaps(other, time, now)))
                throw new CommunityException(CommunityError.Conflict, "This overlaps another confirmed weekly time.");
            time.Status = MeetupStatus.Confirmed;
        }
        else if (request.Action == MeetupAction.Cancel)
        {
            if (group.OwnerId != userId && (time.ProposedById != userId || time.Status != MeetupStatus.Proposed))
                throw new CommunityException(CommunityError.Forbidden, "Only the owner or the author of an unconfirmed proposal can cancel it.");
            time.Status = MeetupStatus.Cancelled;
        }
        else throw new CommunityException(CommunityError.Invalid, "Choose confirm or cancel.");
        time.Revision++;
        return new StatusResponse(EnumNames.ToName(time.Status));
    }, cancellationToken);

    public Task<StatusResponse> RsvpAsync(int userId, int groupId, int id, RsvpRequest request, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        await access.RequireMemberAsync(userId, groupId, cancellationToken);
        var time = await repository.FindMeetupAsync(groupId, id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        if (time.Status == MeetupStatus.Cancelled) throw new CommunityException(CommunityError.Conflict, "This weekly time is no longer available.");
        var rsvp = await repository.FindRsvpAsync(id, userId, cancellationToken);
        if (request.Going && rsvp is null) repository.AddRsvp(new GroupRsvp { MeetupId = id, ProfileId = userId });
        else if (!request.Going && rsvp is not null) repository.RemoveRsvp(rsvp);
        return new StatusResponse(request.Going ? "going" : "not-going");
    }, cancellationToken);
}