using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Repositories;

public class ProfileRepository(CommunityDbContext db) : IProfileRepository
{
    public Task<CommunityProfile> GetProfileAsync(int id) => db.Profiles.SingleAsync(profile => profile.Id == id);
    public Task<List<CommunityProfile>> GetProfilesAsync(IEnumerable<int> ids) => db.Profiles.AsNoTracking().Where(profile => ids.Contains(profile.Id)).ToListAsync();
    public Task<CommunityProfile?> FindProfileByEmailAsync(string email) => db.Profiles.SingleOrDefaultAsync(profile => profile.Email == email);
    public async Task<bool> TryAddProfileAsync(CommunityProfile profile)
    {
        db.Profiles.Add(profile);
        try { await db.SaveChangesAsync(); return true; }
        catch (DbUpdateException error) when (error.InnerException is SqliteException { SqliteExtendedErrorCode: 2067 }
            && error.Entries.Count == 1 && error.Entries[0].Entity == profile)
        {
            if (!await db.Profiles.AsNoTracking().AnyAsync(existing => existing.Email == profile.Email)) throw;
            db.Entry(profile).State = EntityState.Detached;
            return false;
        }
    }
    public async Task SaveChangesAsync() => await db.SaveChangesAsync();
}