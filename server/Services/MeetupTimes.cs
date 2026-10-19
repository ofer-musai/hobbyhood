using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Services;

public static class MeetupTimes
{
    public static void Validate(TimeProposalRequest time, DateTime nowUtc)
    {
        if (time.StartsAt.UtcDateTime <= nowUtc || time.StartsAt.UtcDateTime > nowUtc.AddYears(1))
            throw new CommunityException(CommunityError.Invalid, "Choose a future time within one year and a duration of 15 to 480 minutes.");
        if (!TimeZoneInfo.TryFindSystemTimeZoneById(time.TimeZoneId, out _))
            throw new CommunityException(CommunityError.Invalid, "Choose a valid time zone for the weekly schedule.");
    }

    public static GroupMeetup ToMeetup(TimeProposalRequest time, int groupId, int proposedById) => new()
    {
        GroupId = groupId, ProposedById = proposedById, StartsAtUtc = time.StartsAt.UtcDateTime, TimeZoneId = time.TimeZoneId,
        DurationMinutes = time.DurationMinutes, Notes = time.Notes.Trim()
    };
}
