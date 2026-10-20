using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Repositories;

public class ProfileRepository(CommunityDbContext db) : IProfileRepository
{
    public Task<CommunityProfile> GetProfileAsync(int id, CancellationToken cancellationToken = default) =>
        db.Profiles.SingleAsync(profile => profile.Id == id, cancellationToken);

    public async Task<AccountData> GetAccountDataAsync(int id, CancellationToken cancellationToken = default) => new(
        await db.Profiles.AsNoTracking().SingleAsync(profile => profile.Id == id, cancellationToken),
        await db.Groups.AsNoTracking().Where(group => group.OwnerId == id).ToArrayAsync(cancellationToken),
        await db.Memberships.AsNoTracking().Where(member => member.ProfileId == id).ToArrayAsync(cancellationToken),
        await db.GroupMeetups.AsNoTracking().Where(meeting => meeting.ProposedById == id).ToArrayAsync(cancellationToken),
        await db.Rsvps.AsNoTracking().Where(rsvp => rsvp.ProfileId == id).ToArrayAsync(cancellationToken),
        await db.Messages.AsNoTracking().Where(message => message.AuthorId == id).ToArrayAsync(cancellationToken),
        await db.Reports.AsNoTracking().Where(report => report.ReporterId == id).ToArrayAsync(cancellationToken));

    public async Task DeleteAccountAsync(CommunityProfile profile, CancellationToken cancellationToken = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Groups.Where(group => group.OwnerId == profile.Id).ExecuteDeleteAsync(cancellationToken);
        await db.GroupMeetups.Where(meeting => meeting.ProposedById == profile.Id).ExecuteDeleteAsync(cancellationToken);
        await db.Messages.Where(message => message.AuthorId == profile.Id).ExecuteDeleteAsync(cancellationToken);
        await db.Rsvps.Where(rsvp => rsvp.ProfileId == profile.Id).ExecuteDeleteAsync(cancellationToken);
        await db.Memberships.Where(member => member.ProfileId == profile.Id).ExecuteDeleteAsync(cancellationToken);
        await db.Reports.Where(report => report.ReporterId == profile.Id).ExecuteDeleteAsync(cancellationToken);
        db.Profiles.Remove(profile);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
    }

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