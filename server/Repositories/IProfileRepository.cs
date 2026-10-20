using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Repositories;

public interface IProfileRepository
{
    Task<CommunityProfile> GetProfileAsync(int id, CancellationToken cancellationToken = default);
    Task<AccountData> GetAccountDataAsync(int id, CancellationToken cancellationToken = default);
    Task DeleteAccountAsync(CommunityProfile profile, CancellationToken cancellationToken = default);
    Task<List<CommunityProfile>> GetProfilesAsync(IEnumerable<int> ids);
    Task<CommunityProfile?> FindProfileByEmailAsync(string email);
    Task<bool> TryAddProfileAsync(CommunityProfile profile);
    Task SaveChangesAsync();
}

public record AccountData(
    CommunityProfile Profile,
    IReadOnlyList<HobbyGroup> Groups,
    IReadOnlyList<GroupMembership> Memberships,
    IReadOnlyList<GroupMeetup> Proposals,
    IReadOnlyList<GroupRsvp> Rsvps,
    IReadOnlyList<GroupMessage> Messages,
    IReadOnlyList<ModerationReport> Reports);