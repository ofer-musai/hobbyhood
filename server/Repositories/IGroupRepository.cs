using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Repositories;

public interface IGroupRepository
{
    Task<List<HobbyGroup>> FindGroupsAsync(int excludedOwnerId, string? hobby, GeoBounds bounds);
    Task<List<HobbyGroup>> GetGroupsForProfileAsync(int profileId);
    Task<HobbyGroup?> FindGroupAsync(int id);
    void AddGroup(HobbyGroup group);
    void RemoveGroup(HobbyGroup group);
    Task<List<GroupMembership>> GetMembershipsAsync(IEnumerable<int> groupIds);
    Task<GroupMembership?> FindMembershipAsync(int groupId, int profileId);
    void AddMembership(GroupMembership membership);
    void RemoveMembership(GroupMembership membership);
    Task<List<GroupMeetup>> GetMeetupsAsync(IEnumerable<int> groupIds);
    Task<GroupMeetup?> FindMeetupAsync(int groupId, int id);
    Task<List<GroupMeetup>> GetOpenProposalsAsync(int groupId, int proposedById);
    void AddMeetup(GroupMeetup meetup);
    Task<List<GroupRsvp>> GetRsvpsAsync(IEnumerable<int> meetupIds);
    Task<GroupRsvp?> FindRsvpAsync(int meetupId, int profileId);
    void AddRsvp(GroupRsvp rsvp);
    void RemoveRsvp(GroupRsvp rsvp);
    Task ClearMemberRsvpsAsync(int groupId, int profileId);
    Task<List<GroupMessage>> GetMessagesAsync(int groupId, int afterId, int beforeId, int limit);
    Task<GroupMessage?> FindMessageAsync(int groupId, int id);
    void AddMessage(GroupMessage message);
    void RemoveMessage(GroupMessage message);
    Task SaveChangesAsync();
    Task<T> InTransactionAsync<T>(Func<Task<T>> operation);
}