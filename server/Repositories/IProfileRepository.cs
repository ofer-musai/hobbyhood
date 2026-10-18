using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Repositories;

public interface IProfileRepository
{
    Task<CommunityProfile> GetProfileAsync(int id);
    Task<CommunityProfile?> FindProfileByEmailAsync(string email);
    Task<bool> TryAddProfileAsync(CommunityProfile profile);
    Task SaveChangesAsync();
}