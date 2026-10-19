using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Services;

public static class WeeklySchedule
{
    public static DateTime NextOccurrence(GroupMeetup meeting, DateTime? afterUtc = null)
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById(meeting.TimeZoneId);
        var after = DateTime.SpecifyKind(afterUtc ?? DateTime.UtcNow, DateTimeKind.Utc);
        var anchor = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(meeting.StartsAtUtc, DateTimeKind.Utc), zone);
        var localNow = TimeZoneInfo.ConvertTimeFromUtc(after, zone);
        var candidate = DateTime.SpecifyKind(localNow.Date.AddDays(((int)anchor.DayOfWeek - (int)localNow.DayOfWeek + 7) % 7).Add(anchor.TimeOfDay), DateTimeKind.Unspecified);
        while (zone.IsInvalidTime(candidate) || TimeZoneInfo.ConvertTimeToUtc(candidate, zone) <= after)
            candidate = candidate.AddDays(7);
        return TimeZoneInfo.ConvertTimeToUtc(candidate, zone);
    }

    public static bool SameSlot(GroupMeetup first, GroupMeetup second)
    {
        if (first.TimeZoneId != second.TimeZoneId || first.DurationMinutes != second.DurationMinutes) return false;
        var zone = TimeZoneInfo.FindSystemTimeZoneById(first.TimeZoneId);
        var firstLocal = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(first.StartsAtUtc, DateTimeKind.Utc), zone);
        var secondLocal = TimeZoneInfo.ConvertTimeFromUtc(DateTime.SpecifyKind(second.StartsAtUtc, DateTimeKind.Utc), zone);
        return firstLocal.DayOfWeek == secondLocal.DayOfWeek && firstLocal.TimeOfDay == secondLocal.TimeOfDay;
    }

    public static bool Overlaps(GroupMeetup first, GroupMeetup second, DateTime? afterUtc = null)
    {
        var after = afterUtc ?? DateTime.UtcNow;
        var horizon = after.AddYears(1);
        var firstStart = NextOccurrence(first, after);
        var secondStart = NextOccurrence(second, after);
        while (firstStart < horizon && secondStart < horizon)
        {
            if (firstStart < secondStart.AddMinutes(second.DurationMinutes) && secondStart < firstStart.AddMinutes(first.DurationMinutes)) return true;
            if (firstStart < secondStart) firstStart = NextOccurrence(first, firstStart);
            else secondStart = NextOccurrence(second, secondStart);
        }
        return false;
    }
}