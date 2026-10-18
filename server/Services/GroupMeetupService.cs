using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupMeetupService(IGroupRepository repository, GroupService groups)
{
    public async Task<GroupMeetupResponse[]> GetAsync(int userId, int groupId)
    {
        await groups.RequireMemberAsync(userId, groupId);
        var times = await repository.GetMeetupsAsync([groupId]);
        var people = (await repository.GetProfilesAsync(times.Select(time => time.ProposedById).Distinct())).ToDictionary(profile => profile.Id);
        var rsvps = await repository.GetRsvpsAsync(times.Select(time => time.Id));
        return times.Select(time => new GroupMeetupResponse(time.Id, ProfileService.PublicProfile(people[time.ProposedById]), time.StartsAtUtc,
            time.DurationMinutes, time.Notes, time.Status, time.Revision, rsvps.Count(rsvp => rsvp.MeetupId == time.Id),
            rsvps.Any(rsvp => rsvp.MeetupId == time.Id && rsvp.ProfileId == userId))).ToArray();
    }

    public Task<IdResponse> ProposeAsync(int userId, int groupId, TimeProposalRequest request) => repository.InTransactionAsync(async () =>
    {
        await groups.RequireMemberAsync(userId, groupId);
        GroupService.ValidateTime(request);
        var times = await repository.GetMeetupsAsync([groupId]);
        if (times.Any(time => time.Status != "cancelled" && time.StartsAtUtc == request.StartsAt.UtcDateTime && time.DurationMinutes == request.DurationMinutes))
            throw new CommunityException(CommunityError.Conflict, "This time is already proposed. RSVP to it instead.");
        var meetup = new GroupMeetup { GroupId = groupId, ProposedById = userId, StartsAtUtc = request.StartsAt.UtcDateTime, DurationMinutes = request.DurationMinutes, Notes = request.Notes.Trim() };
        repository.AddMeetup(meetup);
        await repository.SaveChangesAsync();
        repository.AddRsvp(new GroupRsvp { MeetupId = meetup.Id, ProfileId = userId });
        return new IdResponse(meetup.Id);
    });

    public Task<StatusResponse> DecideAsync(int userId, int groupId, int id, GroupMeetupDecision request) => repository.InTransactionAsync(async () =>
    {
        var group = await groups.RequireMemberAsync(userId, groupId);
        var time = await repository.FindMeetupAsync(groupId, id) ?? throw new CommunityException(CommunityError.NotFound);
        if (time.Revision != request.Revision || time.Status == "cancelled" || time.StartsAtUtc <= DateTime.UtcNow)
            throw new CommunityException(CommunityError.Conflict, "This meeting changed or is no longer available. Refresh the group.");
        if (request.Action == "confirm")
        {
            if (group.OwnerId != userId) throw new CommunityException(CommunityError.Forbidden, "Only the owner can confirm a meeting.");
            if (time.Status != "proposed") throw new CommunityException(CommunityError.Conflict, "This meeting is already confirmed.");
            var times = await repository.GetMeetupsAsync([groupId]);
            if (times.Any(other => other.Id != id && other.Status == "confirmed" && other.StartsAtUtc < time.StartsAtUtc.AddMinutes(time.DurationMinutes)
                && other.StartsAtUtc.AddMinutes(other.DurationMinutes) > time.StartsAtUtc))
                throw new CommunityException(CommunityError.Conflict, "This overlaps another confirmed group meeting.");
            time.Status = "confirmed";
        }
        else if (request.Action == "cancel")
        {
            if (group.OwnerId != userId && (time.ProposedById != userId || time.Status != "proposed"))
                throw new CommunityException(CommunityError.Forbidden, "Only the owner or the author of an unconfirmed proposal can cancel it.");
            time.Status = "cancelled";
        }
        else throw new CommunityException(CommunityError.Invalid, "Choose confirm or cancel.");
        time.Revision++;
        return new StatusResponse(time.Status);
    });

    public Task<StatusResponse> RsvpAsync(int userId, int groupId, int id, RsvpRequest request) => repository.InTransactionAsync(async () =>
    {
        await groups.RequireMemberAsync(userId, groupId);
        var time = await repository.FindMeetupAsync(groupId, id) ?? throw new CommunityException(CommunityError.NotFound);
        if (time.Status == "cancelled" || time.StartsAtUtc <= DateTime.UtcNow) throw new CommunityException(CommunityError.Conflict, "This meeting is no longer available.");
        var rsvp = await repository.FindRsvpAsync(id, userId);
        if (request.Going && rsvp is null) repository.AddRsvp(new GroupRsvp { MeetupId = id, ProfileId = userId });
        else if (!request.Going && rsvp is not null) repository.RemoveRsvp(rsvp);
        return new StatusResponse(request.Going ? "going" : "not-going");
    });
}