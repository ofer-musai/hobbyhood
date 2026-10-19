using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Repositories;

public class GroupRepository(CommunityDbContext db) : IGroupRepository
{
    public Task<List<HobbyGroup>> FindGroupsAsync(int excludedOwnerId, string? hobby, GeoBounds bounds)
    {
        var query = db.Groups.AsNoTracking().Where(group => group.OwnerId != excludedOwnerId
            && group.Latitude >= bounds.MinLatitude && group.Latitude <= bounds.MaxLatitude);
        if (bounds.MinLongitude is { } minLongitude && bounds.MaxLongitude is { } maxLongitude)
            query = query.Where(group => group.Longitude >= minLongitude && group.Longitude <= maxLongitude);
        if (!string.IsNullOrEmpty(hobby)) query = query.Where(group => group.Hobby == hobby);
        return query.ToListAsync();
    }
    public Task<List<HobbyGroup>> GetGroupsForProfileAsync(int profileId) => db.Groups.AsNoTracking()
        .Where(group => group.OwnerId == profileId || db.Memberships.Any(member => member.GroupId == group.Id && member.ProfileId == profileId)).ToListAsync();
    public Task<HobbyGroup?> FindGroupAsync(int id) => db.Groups.SingleOrDefaultAsync(group => group.Id == id);
    public void AddGroup(HobbyGroup group) => db.Groups.Add(group);
    public void RemoveGroup(HobbyGroup group) => db.Groups.Remove(group);
    public Task<List<GroupMembership>> GetMembershipsAsync(IEnumerable<int> groupIds) => db.Memberships.AsNoTracking().Where(member => groupIds.Contains(member.GroupId)).ToListAsync();
    public Task<GroupMembership?> FindMembershipAsync(int groupId, int profileId) => db.Memberships.SingleOrDefaultAsync(member => member.GroupId == groupId && member.ProfileId == profileId);
    public void AddMembership(GroupMembership membership) => db.Memberships.Add(membership);
    public void RemoveMembership(GroupMembership membership) => db.Memberships.Remove(membership);
    public Task<List<GroupMeetup>> GetMeetupsAsync(IEnumerable<int> groupIds) => db.GroupMeetups.AsNoTracking().Where(meetup => groupIds.Contains(meetup.GroupId)).OrderBy(meetup => meetup.StartsAtUtc).ToListAsync();
    public Task<GroupMeetup?> FindMeetupAsync(int groupId, int id) => db.GroupMeetups.SingleOrDefaultAsync(meetup => meetup.GroupId == groupId && meetup.Id == id);
    public Task<List<GroupMeetup>> GetOpenProposalsAsync(int groupId, int proposedById) => db.GroupMeetups
        .Where(meetup => meetup.GroupId == groupId && meetup.ProposedById == proposedById && meetup.Status == MeetupStatus.Proposed).ToListAsync();
    public void AddMeetup(GroupMeetup meetup) => db.GroupMeetups.Add(meetup);
    public Task<List<GroupRsvp>> GetRsvpsAsync(IEnumerable<int> meetupIds) => db.Rsvps.AsNoTracking().Where(rsvp => meetupIds.Contains(rsvp.MeetupId)).ToListAsync();
    public Task<GroupRsvp?> FindRsvpAsync(int meetupId, int profileId) => db.Rsvps.SingleOrDefaultAsync(rsvp => rsvp.MeetupId == meetupId && rsvp.ProfileId == profileId);
    public void AddRsvp(GroupRsvp rsvp) => db.Rsvps.Add(rsvp);
    public void RemoveRsvp(GroupRsvp rsvp) => db.Rsvps.Remove(rsvp);
    public async Task ClearMemberRsvpsAsync(int groupId, int profileId) => await db.Rsvps.Where(rsvp => rsvp.ProfileId == profileId && db.GroupMeetups.Any(meetup => meetup.Id == rsvp.MeetupId && meetup.GroupId == groupId)).ExecuteDeleteAsync();
    public async Task<List<GroupMessage>> GetMessagesAsync(int groupId, int afterId, int beforeId, int limit)
    {
        var query = db.Messages.AsNoTracking().Where(message => message.GroupId == groupId);
        if (afterId > 0) return await query.Where(message => message.Id > afterId).OrderBy(message => message.Id).Take(limit).ToListAsync();
        if (beforeId > 0) query = query.Where(message => message.Id < beforeId);
        return await query.OrderByDescending(message => message.Id).Take(limit).ToListAsync();
    }
    public Task<GroupMessage?> FindMessageAsync(int groupId, int id) => db.Messages.SingleOrDefaultAsync(message => message.GroupId == groupId && message.Id == id);
    public void AddMessage(GroupMessage message) => db.Messages.Add(message);
    public void RemoveMessage(GroupMessage message) => db.Messages.Remove(message);
    public async Task SaveChangesAsync() => await db.SaveChangesAsync();
    public async Task<T> InTransactionAsync<T>(Func<Task<T>> operation)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var result = await operation();
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return result;
    }
}