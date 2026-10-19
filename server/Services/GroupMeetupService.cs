using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Infrastructure;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupMeetupService(IGroupRepository repository, IProfileRepository profiles, GroupAccess access, TimeProvider clock)
{
    public async Task<GroupMeetupResponse[]> GetAsync(int userId, int groupId)
    {
        await access.RequireMemberAsync(userId, groupId);
        var times = await repository.GetMeetupsAsync([groupId]);
        var people = (await profiles.GetProfilesAsync(times.Select(time => time.ProposedById).Distinct())).ToDictionary(profile => profile.Id);
        var rsvps = (await repository.GetRsvpsAsync(times.Select(time => time.Id))).ToLookup(rsvp => rsvp.MeetupId);
        var now = clock.GetUtcNow().UtcDateTime;
        return times.Select(time => new GroupMeetupResponse(time.Id, people[time.ProposedById].ToPublicProfile(), WeeklySchedule.NextOccurrence(time, now),
            time.DurationMinutes, time.Notes, time.Status, time.Revision, rsvps[time.Id].Count(),
            rsvps[time.Id].Any(rsvp => rsvp.ProfileId == userId), time.TimeZoneId)).OrderBy(time => time.StartsAtUtc).ToArray();
    }

    public Task<IdResponse> ProposeAsync(int userId, int groupId, TimeProposalRequest request) => repository.InTransactionAsync(async () =>
    {
        await access.RequireMemberAsync(userId, groupId);
        MeetupTimes.Validate(request, clock.GetUtcNow().UtcDateTime);
        var times = await repository.GetMeetupsAsync([groupId]);
        var meetup = MeetupTimes.ToMeetup(request, groupId, userId);
        if (times.Any(time => time.Status != MeetupStatus.Cancelled && WeeklySchedule.SameSlot(time, meetup)))
            throw new CommunityException(CommunityError.Conflict, "This weekly time is already proposed. Mark your availability instead.");
        repository.AddMeetup(meetup);
        await repository.SaveChangesAsync();
        repository.AddRsvp(new GroupRsvp { MeetupId = meetup.Id, ProfileId = userId });
        return new IdResponse(meetup.Id);
    });

    public Task<StatusResponse> DecideAsync(int userId, int groupId, int id, GroupMeetupDecision request) => repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireMemberAsync(userId, groupId);
        var time = await repository.FindMeetupAsync(groupId, id) ?? throw new CommunityException(CommunityError.NotFound);
        if (time.Revision != request.Revision || time.Status == MeetupStatus.Cancelled)
            throw new CommunityException(CommunityError.Conflict, "This weekly time changed or is no longer available. Refresh the group.");
        if (request.Action == MeetupAction.Confirm)
        {
            if (group.OwnerId != userId) throw new CommunityException(CommunityError.Forbidden, "Only the owner can confirm a meeting.");
            if (time.Status != MeetupStatus.Proposed) throw new CommunityException(CommunityError.Conflict, "This meeting is already confirmed.");
            var times = await repository.GetMeetupsAsync([groupId]);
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
    });

    public Task<StatusResponse> RsvpAsync(int userId, int groupId, int id, RsvpRequest request) => repository.InTransactionAsync(async () =>
    {
        await access.RequireMemberAsync(userId, groupId);
        var time = await repository.FindMeetupAsync(groupId, id) ?? throw new CommunityException(CommunityError.NotFound);
        if (time.Status == MeetupStatus.Cancelled) throw new CommunityException(CommunityError.Conflict, "This weekly time is no longer available.");
        var rsvp = await repository.FindRsvpAsync(id, userId);
        if (request.Going && rsvp is null) repository.AddRsvp(new GroupRsvp { MeetupId = id, ProfileId = userId });
        else if (!request.Going && rsvp is not null) repository.RemoveRsvp(rsvp);
        return new StatusResponse(request.Going ? "going" : "not-going");
    });
}