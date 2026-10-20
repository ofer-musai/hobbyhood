using System.Globalization;
using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.InfrastructureServices;

public sealed class CommunityUserStore(CommunityDbContext db, IProfileRepository profiles) :
    IUserPasswordStore<CommunityProfile>, IUserEmailStore<CommunityProfile>,
    IUserSecurityStampStore<CommunityProfile>, IUserLockoutStore<CommunityProfile>
{
    public void Dispose() { }
    public Task<string> GetUserIdAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult(user.Id.ToString(CultureInfo.InvariantCulture));
    public Task<string?> GetUserNameAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult<string?>(user.Email);
    public Task SetUserNameAsync(CommunityProfile user, string? userName, CancellationToken cancellationToken) { user.Email = userName?.Trim().ToLowerInvariant() ?? ""; return Task.CompletedTask; }
    public Task<string?> GetNormalizedUserNameAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult<string?>(user.Email.ToUpperInvariant());
    public Task SetNormalizedUserNameAsync(CommunityProfile user, string? normalizedName, CancellationToken cancellationToken) => Task.CompletedTask;
    public async Task<IdentityResult> CreateAsync(CommunityProfile user, CancellationToken cancellationToken) =>
        await profiles.TryAddProfileAsync(user) ? IdentityResult.Success : IdentityResult.Failed(new IdentityError { Code = "DuplicateEmail", Description = "An account with this email already exists." });
    public async Task<IdentityResult> UpdateAsync(CommunityProfile user, CancellationToken cancellationToken)
    {
        await db.SaveChangesAsync(cancellationToken);
        return IdentityResult.Success;
    }
    public async Task<IdentityResult> DeleteAsync(CommunityProfile user, CancellationToken cancellationToken)
    {
        db.Profiles.Remove(user);
        await db.SaveChangesAsync(cancellationToken);
        return IdentityResult.Success;
    }
    public Task<CommunityProfile?> FindByIdAsync(string userId, CancellationToken cancellationToken) =>
        int.TryParse(userId, CultureInfo.InvariantCulture, out var id) ? db.Profiles.SingleOrDefaultAsync(user => user.Id == id, cancellationToken) : Task.FromResult<CommunityProfile?>(null);
    public Task<CommunityProfile?> FindByNameAsync(string normalizedUserName, CancellationToken cancellationToken) => FindByEmailAsync(normalizedUserName, cancellationToken);
    public Task SetPasswordHashAsync(CommunityProfile user, string? passwordHash, CancellationToken cancellationToken) { user.PasswordHash = passwordHash ?? ""; return Task.CompletedTask; }
    public Task<string?> GetPasswordHashAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult<string?>(user.PasswordHash);
    public Task<bool> HasPasswordAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult(user.PasswordHash.Length > 0);
    public Task SetEmailAsync(CommunityProfile user, string? email, CancellationToken cancellationToken) { user.Email = email?.Trim().ToLowerInvariant() ?? ""; return Task.CompletedTask; }
    public Task<string?> GetEmailAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult<string?>(user.Email);
    public Task<bool> GetEmailConfirmedAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult(user.EmailConfirmed);
    public Task SetEmailConfirmedAsync(CommunityProfile user, bool confirmed, CancellationToken cancellationToken) { user.EmailConfirmed = confirmed; return Task.CompletedTask; }
    public Task<CommunityProfile?> FindByEmailAsync(string normalizedEmail, CancellationToken cancellationToken)
    {
        var email = normalizedEmail.Trim().ToLowerInvariant();
        return db.Profiles.SingleOrDefaultAsync(user => user.Email == email, cancellationToken);
    }
    public Task<string?> GetNormalizedEmailAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult<string?>(user.Email.ToUpperInvariant());
    public Task SetNormalizedEmailAsync(CommunityProfile user, string? normalizedEmail, CancellationToken cancellationToken) => Task.CompletedTask;
    public Task SetSecurityStampAsync(CommunityProfile user, string stamp, CancellationToken cancellationToken) { user.SecurityStamp = stamp; return Task.CompletedTask; }
    public Task<string?> GetSecurityStampAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult<string?>(user.SecurityStamp);
    public Task<DateTimeOffset?> GetLockoutEndDateAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult(user.LockoutEnd);
    public Task SetLockoutEndDateAsync(CommunityProfile user, DateTimeOffset? lockoutEnd, CancellationToken cancellationToken) { user.LockoutEnd = lockoutEnd; return Task.CompletedTask; }
    public async Task<int> IncrementAccessFailedCountAsync(CommunityProfile user, CancellationToken cancellationToken)
    {
        var updated = await db.Profiles.Where(profile => profile.Id == user.Id)
            .ExecuteUpdateAsync(setters => setters.SetProperty(profile => profile.AccessFailedCount, profile => profile.AccessFailedCount + 1), cancellationToken);
        if (updated != 1) throw new InvalidOperationException("The account no longer exists.");
        var count = await db.Profiles.Where(profile => profile.Id == user.Id)
            .Select(profile => profile.AccessFailedCount).SingleAsync(cancellationToken);
        user.AccessFailedCount = count;
        // Identity's later save must not overwrite increments committed by another request.
        db.Entry(user).Property(profile => profile.AccessFailedCount).OriginalValue = count;
        db.Entry(user).Property(profile => profile.AccessFailedCount).IsModified = false;
        return count;
    }
    public Task ResetAccessFailedCountAsync(CommunityProfile user, CancellationToken cancellationToken) { user.AccessFailedCount = 0; return Task.CompletedTask; }
    public Task<int> GetAccessFailedCountAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult(user.AccessFailedCount);
    public Task<bool> GetLockoutEnabledAsync(CommunityProfile user, CancellationToken cancellationToken) => Task.FromResult(true);
    public Task SetLockoutEnabledAsync(CommunityProfile user, bool enabled, CancellationToken cancellationToken) =>
        enabled ? Task.CompletedTask : throw new NotSupportedException("Lockout cannot be disabled for community accounts.");
}
