using BaseWebApp.Server.Models;
using BaseWebApp.Server.Contracts;

namespace BaseWebApp.Server.Repositories;

public interface IGroupRepository
{
    Task<List<GroupSummary>> GetGroupPageAsync(CommunityProfile viewer, bool mine, string? search, string? hobby, double radius, string sort, int offset, int limit, CancellationToken cancellationToken = default);
    Task<List<GroupMembership>> GetRosterPageAsync(int groupId, MembershipStatus status, int offset, int limit, CancellationToken cancellationToken = default);
    Task<List<GroupMeetup>> GetMeetupPageAsync(int groupId, int offset, int limit, bool activeOnly = false, CancellationToken cancellationToken = default);
    Task<List<RsvpSummary>> GetRsvpSummariesAsync(int[] meetupIds, int userId, CancellationToken cancellationToken = default);
    Task<int> CountOwnedGroupsAsync(int userId, CancellationToken cancellationToken = default);
    Task<int> CountPendingJoinsAsync(int userId, CancellationToken cancellationToken = default);
    Task<GroupSummary> GetGroupSummaryAsync(HobbyGroup group, int userId, CancellationToken cancellationToken = default);
    Task<int> CountMessagesAsync(int groupId, CancellationToken cancellationToken = default);
    Task<HobbyGroup?> FindGroupAsync(int id, CancellationToken cancellationToken = default);
    void AddGroup(HobbyGroup group);
    void RemoveGroup(HobbyGroup group);
    Task<GroupMembership?> FindMembershipAsync(int groupId, int profileId, CancellationToken cancellationToken = default);
    void AddMembership(GroupMembership membership);
    void RemoveMembership(GroupMembership membership);
    Task<GroupMeetup?> FindMeetupAsync(int groupId, int id, CancellationToken cancellationToken = default);
    Task<List<GroupMeetup>> GetOpenProposalsAsync(int groupId, int proposedById, CancellationToken cancellationToken = default);
    void AddMeetup(GroupMeetup meetup);
    Task<GroupRsvp?> FindRsvpAsync(int meetupId, int profileId, CancellationToken cancellationToken = default);
    void AddRsvp(GroupRsvp rsvp);
    void RemoveRsvp(GroupRsvp rsvp);
    Task ClearMemberRsvpsAsync(int groupId, int profileId, CancellationToken cancellationToken = default);
    Task<List<GroupMessage>> GetMessagesAsync(int groupId, int afterId, int beforeId, int limit, CancellationToken cancellationToken = default);
    Task<GroupMessage?> FindMessageAsync(int groupId, int id, CancellationToken cancellationToken = default);
    void AddMessage(GroupMessage message);
    void RemoveMessage(GroupMessage message);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
    Task<T> InTransactionAsync<T>(Func<Task<T>> operation, CancellationToken cancellationToken = default);
}