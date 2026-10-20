using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Contracts;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Repositories;

public class GroupRepository(CommunityDbContext db) : IGroupRepository
{
    public async Task<List<GroupSummary>> GetGroupPageAsync(CommunityProfile viewer, bool mine, string? search, string? hobby, double radius, string sort, int offset, int limit, CancellationToken cancellationToken = default)
    {
        var query = db.Groups.AsNoTracking();
        if (mine)
            query = query.Where(group => group.OwnerId == viewer.Id || db.Memberships.Any(member => member.GroupId == group.Id && member.ProfileId == viewer.Id));
        else
        {
            var bounds = Geo.Bounds(viewer.Latitude, viewer.Longitude, radius + 0.05);
            query = query.Where(group => group.OwnerId != viewer.Id && group.Latitude >= bounds.MinLatitude && group.Latitude <= bounds.MaxLatitude);
            if (bounds.MinLongitude is { } min && bounds.MaxLongitude is { } max)
                query = query.Where(group => group.Longitude >= min && group.Longitude <= max);
            if (!string.IsNullOrEmpty(hobby)) query = query.Where(group => group.Hobby == hobby);
            if (!string.IsNullOrWhiteSpace(search))
            {
                var text = search.ToLower();
                query = query.Where(group => (group.Name + " " + group.Description + " " + group.Hobby + " " + group.Location).ToLower().Contains(text));
            }
        }
        var latitude = viewer.Latitude * Math.PI / 180;
        var longitude = viewer.Longitude * Math.PI / 180;
        var ranked = query.Select(group => new
        {
            Group = group,
            Distance = Math.Round(6371 * 2 * Math.Asin(Math.Min(1, Math.Sqrt(
                Math.Pow(Math.Sin((group.Latitude * Math.PI / 180 - latitude) / 2), 2)
                + Math.Cos(latitude) * Math.Cos(group.Latitude * Math.PI / 180)
                * Math.Pow(Math.Sin((group.Longitude * Math.PI / 180 - longitude) / 2), 2)))), 1),
            Preferred = viewer.Hobbies.Contains(group.Hobby)
        });
        if (!mine) ranked = ranked.Where(item => item.Distance <= radius);
        var ordered = sort == "distance"
            ? ranked.OrderBy(item => item.Distance).ThenBy(item => item.Group.Id)
            : ranked.OrderByDescending(item => item.Preferred).ThenBy(item => item.Distance).ThenBy(item => item.Group.Id);
        var rows = await ordered.Skip(offset).Take(limit).Select(item => new
        {
            item.Group,
            Count = db.Memberships.Count(member => member.GroupId == item.Group.Id && member.Status == MembershipStatus.Member),
            Membership = db.Memberships.Where(member => member.GroupId == item.Group.Id && member.ProfileId == viewer.Id)
                .Select(member => (MembershipStatus?)member.Status).FirstOrDefault()
        }).ToListAsync(cancellationToken);
        var result = new List<GroupSummary>();
        foreach (var row in rows)
        {
            var times = await db.GroupMeetups.AsNoTracking().Where(time => time.GroupId == row.Group.Id && time.Status != MeetupStatus.Cancelled)
                .OrderBy(time => time.Id).Take(100).ToArrayAsync(cancellationToken);
            result.Add(new GroupSummary(row.Group, row.Count, row.Membership, times));
        }
        return result;
    }

    public Task<List<GroupMembership>> GetRosterPageAsync(int groupId, MembershipStatus status, int offset, int limit, CancellationToken cancellationToken = default) =>
        db.Memberships.AsNoTracking().Where(member => member.GroupId == groupId && member.Status == status)
            .OrderBy(member => member.ProfileId).Skip(offset).Take(limit).ToListAsync(cancellationToken);
    public Task<List<GroupMeetup>> GetMeetupPageAsync(int groupId, int offset, int limit, bool activeOnly = false, CancellationToken cancellationToken = default) =>
        db.GroupMeetups.AsNoTracking().Where(time => time.GroupId == groupId && (!activeOnly || time.Status != MeetupStatus.Cancelled))
            .OrderBy(time => time.Id).Skip(offset).Take(limit).ToListAsync(cancellationToken);
    public Task<List<RsvpSummary>> GetRsvpSummariesAsync(int[] meetupIds, int userId, CancellationToken cancellationToken = default) =>
        db.Rsvps.AsNoTracking().Where(rsvp => meetupIds.Contains(rsvp.MeetupId)).GroupBy(rsvp => rsvp.MeetupId)
            .Select(group => new RsvpSummary(group.Key, group.Count(), group.Any(rsvp => rsvp.ProfileId == userId))).ToListAsync(cancellationToken);
    public Task<int> CountOwnedGroupsAsync(int userId, CancellationToken cancellationToken = default) =>
        db.Groups.CountAsync(group => group.OwnerId == userId, cancellationToken);
    public Task<int> CountPendingJoinsAsync(int userId, CancellationToken cancellationToken = default) =>
        db.Memberships.CountAsync(member => member.ProfileId == userId && member.Status == MembershipStatus.Pending, cancellationToken);
    public async Task<GroupSummary> GetGroupSummaryAsync(HobbyGroup group, int userId, CancellationToken cancellationToken = default) =>
        new(group, await db.Memberships.CountAsync(member => member.GroupId == group.Id && member.Status == MembershipStatus.Member, cancellationToken),
            await db.Memberships.Where(member => member.GroupId == group.Id && member.ProfileId == userId).Select(member => (MembershipStatus?)member.Status).FirstOrDefaultAsync(cancellationToken),
            (await GetMeetupPageAsync(group.Id, 0, 100, true, cancellationToken)).ToArray());
    public Task<int> CountMessagesAsync(int groupId, CancellationToken cancellationToken = default) =>
        db.Messages.CountAsync(message => message.GroupId == groupId, cancellationToken);
    public Task<HobbyGroup?> FindGroupAsync(int id, CancellationToken cancellationToken = default) => db.Groups.SingleOrDefaultAsync(group => group.Id == id, cancellationToken);
    public void AddGroup(HobbyGroup group) => db.Groups.Add(group);
    public void RemoveGroup(HobbyGroup group) => db.Groups.Remove(group);
    public Task<GroupMembership?> FindMembershipAsync(int groupId, int profileId, CancellationToken cancellationToken = default) => db.Memberships.SingleOrDefaultAsync(member => member.GroupId == groupId && member.ProfileId == profileId, cancellationToken);
    public void AddMembership(GroupMembership membership) => db.Memberships.Add(membership);
    public void RemoveMembership(GroupMembership membership) => db.Memberships.Remove(membership);
    public Task<GroupMeetup?> FindMeetupAsync(int groupId, int id, CancellationToken cancellationToken = default) => db.GroupMeetups.SingleOrDefaultAsync(meetup => meetup.GroupId == groupId && meetup.Id == id, cancellationToken);
    public Task<List<GroupMeetup>> GetOpenProposalsAsync(int groupId, int proposedById, CancellationToken cancellationToken = default) => db.GroupMeetups
        .Where(meetup => meetup.GroupId == groupId && meetup.ProposedById == proposedById && meetup.Status == MeetupStatus.Proposed).ToListAsync(cancellationToken);
    public void AddMeetup(GroupMeetup meetup) => db.GroupMeetups.Add(meetup);
    public Task<GroupRsvp?> FindRsvpAsync(int meetupId, int profileId, CancellationToken cancellationToken = default) => db.Rsvps.SingleOrDefaultAsync(rsvp => rsvp.MeetupId == meetupId && rsvp.ProfileId == profileId, cancellationToken);
    public void AddRsvp(GroupRsvp rsvp) => db.Rsvps.Add(rsvp);
    public void RemoveRsvp(GroupRsvp rsvp) => db.Rsvps.Remove(rsvp);
    public async Task ClearMemberRsvpsAsync(int groupId, int profileId, CancellationToken cancellationToken = default) => await db.Rsvps.Where(rsvp => rsvp.ProfileId == profileId && db.GroupMeetups.Any(meetup => meetup.Id == rsvp.MeetupId && meetup.GroupId == groupId)).ExecuteDeleteAsync(cancellationToken);
    public async Task<List<GroupMessage>> GetMessagesAsync(int groupId, int afterId, int beforeId, int limit, CancellationToken cancellationToken = default)
    {
        var query = db.Messages.AsNoTracking().Where(message => message.GroupId == groupId);
        if (afterId > 0) return await query.Where(message => message.Id > afterId).OrderBy(message => message.Id).Take(limit).ToListAsync(cancellationToken);
        if (beforeId > 0) query = query.Where(message => message.Id < beforeId);
        return await query.OrderByDescending(message => message.Id).Take(limit).ToListAsync(cancellationToken);
    }
    public Task<GroupMessage?> FindMessageAsync(int groupId, int id, CancellationToken cancellationToken = default) => db.Messages.SingleOrDefaultAsync(message => message.GroupId == groupId && message.Id == id, cancellationToken);
    public void AddMessage(GroupMessage message) => db.Messages.Add(message);
    public void RemoveMessage(GroupMessage message) => db.Messages.Remove(message);
    public async Task SaveChangesAsync(CancellationToken cancellationToken = default) => await db.SaveChangesAsync(cancellationToken);
    public async Task<T> InTransactionAsync<T>(Func<Task<T>> operation, CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var result = await operation();
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        return result;
    }
}