using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;
using BaseWebApp.Server.InfrastructureServices;
using Microsoft.AspNetCore.Identity;

namespace BaseWebApp.Server.Services;

public class ProfileService(IProfileRepository repository, UserManager<CommunityProfile> users,
    AccountEmail email, IConfiguration configuration, ILogger<ProfileService> logger)
{
    private static readonly CommunityProfile Dummy = new();
    private static readonly string DummyHash = new PasswordHasher<CommunityProfile>().HashPassword(Dummy, Guid.NewGuid().ToString("N"));
    private bool RequireConfirmation => configuration.GetValue("Accounts:RequireConfirmedEmail", true);
    public IReadOnlyList<string> Hobbies => HobbyCatalog.All;

    public async Task<OwnProfileResponse> GetAsync(int userId) => (await repository.GetProfileAsync(userId)).ToOwnProfile();

    public async Task<AccountExportResponse> ExportAsync(int userId, CancellationToken cancellationToken = default)
    {
        var data = await repository.GetAccountDataAsync(userId, cancellationToken);
        return new AccountExportResponse(data.Profile.ToOwnProfile(), data.Groups, data.Memberships,
            data.Proposals, data.Rsvps, data.Messages, data.Reports);
    }

    public async Task DeleteAsync(int userId, DeleteAccountRequest request, CancellationToken cancellationToken = default)
    {
        var account = await repository.GetProfileAsync(userId, cancellationToken);
        if (await users.IsLockedOutAsync(account)) throw new CommunityException(CommunityError.Unauthorized, "This account is temporarily locked.");
        if (!await users.CheckPasswordAsync(account, request.Password))
        {
            Ensure(await users.AccessFailedAsync(account));
            throw new CommunityException(CommunityError.Unauthorized, "Password is incorrect.");
        }
        await repository.DeleteAccountAsync(account, cancellationToken);
        logger.LogInformation("Account deleted for profile {ProfileId}.", userId);
    }

    public async Task<OwnProfileResponse> LoginAsync(LoginRequest request)
    {
        var profile = await users.FindByEmailAsync(request.Email);
        if (profile is null)
        {
            users.PasswordHasher.VerifyHashedPassword(Dummy, DummyHash, request.Password);
            throw new CommunityException(CommunityError.Unauthorized, "Email or password is incorrect.");
        }
        if (profile.IsSuspended || await users.IsLockedOutAsync(profile))
            throw new CommunityException(CommunityError.Unauthorized, "Email or password is incorrect, or the account is unavailable.");
        if (!await users.CheckPasswordAsync(profile, request.Password))
        {
            Ensure(await users.AccessFailedAsync(profile));
            logger.LogInformation("Account login failed for profile {ProfileId}.", profile.Id);
            throw new CommunityException(CommunityError.Unauthorized, "Email or password is incorrect.");
        }
        if (RequireConfirmation && !profile.EmailConfirmed)
            throw new CommunityException(CommunityError.Unauthorized, "Verify your email before signing in. You can request a new verification email.");
        Ensure(await users.ResetAccessFailedCountAsync(profile));
        logger.LogInformation("Account login succeeded for profile {ProfileId}.", profile.Id);
        return profile.ToOwnProfile();
    }

    public async Task<OwnProfileResponse> DemoAsync()
    {
        var profile = await repository.FindProfileByEmailAsync("alex@hobbyhood.demo");
        return profile is null ? throw new CommunityException(CommunityError.NotFound) : profile.ToOwnProfile();
    }

    public async Task<OwnProfileResponse?> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default)
    {
        Validate(request);
        var email = request.Email.Trim().ToLowerInvariant();
        if (await repository.FindProfileByEmailAsync(email) is not null)
        {
            if (RequireConfirmation) return null;
            throw new CommunityException(CommunityError.Conflict, "An account with this email already exists.");
        }
        var profile = new CommunityProfile { Email = email, EmailConfirmed = !RequireConfirmation };
        Apply(profile, request);
        var result = await users.CreateAsync(profile, request.Password);
        if (!result.Succeeded && result.Errors.All(error => error.Code is "DuplicateEmail" or "DuplicateUserName"))
        {
            if (RequireConfirmation) return null;
            throw new CommunityException(CommunityError.Conflict, "An account with this email already exists.");
        }
        Ensure(result);
        logger.LogInformation("Account registered for profile {ProfileId}.", profile.Id);
        if (RequireConfirmation)
        {
            await SendVerificationAsync(profile, cancellationToken);
            return null;
        }
        return profile.ToOwnProfile();
    }

    public async Task RequestEmailAsync(string address, bool reset, CancellationToken cancellationToken)
    {
        var profile = await users.FindByEmailAsync(address);
        if (profile is null || profile.IsSuspended) return;
        if (reset && profile.EmailConfirmed)
            await email.SendAsync(profile.Email, "reset", await users.GeneratePasswordResetTokenAsync(profile), cancellationToken);
        else if (!reset && !profile.EmailConfirmed)
            await SendVerificationAsync(profile, cancellationToken);
    }

    private async Task SendVerificationAsync(CommunityProfile profile, CancellationToken cancellationToken) =>
        await email.SendAsync(profile.Email, "verify", await users.GenerateEmailConfirmationTokenAsync(profile), cancellationToken);

    public async Task ConfirmEmailAsync(string address, string token)
    {
        var profile = await users.FindByEmailAsync(address);
        if (profile is null || profile.IsSuspended || profile.EmailConfirmed)
            throw new CommunityException(CommunityError.Invalid, "This verification link is invalid or has expired.");
        Ensure(await users.ConfirmEmailAsync(profile, token));
        Ensure(await users.UpdateSecurityStampAsync(profile));
        logger.LogInformation("Email confirmed for profile {ProfileId}.", profile.Id);
    }

    public async Task ResetPasswordAsync(string address, string token, string password)
    {
        var profile = await users.FindByEmailAsync(address);
        if (profile is null || profile.IsSuspended || !profile.EmailConfirmed)
            throw new CommunityException(CommunityError.Invalid, "This reset link is invalid or has expired.");
        Ensure(await users.ResetPasswordAsync(profile, token, password));
        Ensure(await users.SetLockoutEndDateAsync(profile, null));
        Ensure(await users.ResetAccessFailedCountAsync(profile));
        logger.LogInformation("Password reset for profile {ProfileId}; existing sessions revoked.", profile.Id);
    }

    public async Task ChangePasswordAsync(int userId, string currentPassword, string newPassword)
    {
        var profile = await repository.GetProfileAsync(userId);
        if (await users.IsLockedOutAsync(profile)) throw new CommunityException(CommunityError.Unauthorized, "This account is temporarily locked.");
        var result = await users.ChangePasswordAsync(profile, currentPassword, newPassword);
        if (!result.Succeeded && result.Errors.Any(error => error.Code == "PasswordMismatch")) Ensure(await users.AccessFailedAsync(profile));
        Ensure(result);
        logger.LogInformation("Password changed for profile {ProfileId}; existing sessions revoked.", userId);
    }

    public async Task RevokeSessionsAsync(int userId)
    {
        Ensure(await users.UpdateSecurityStampAsync(await repository.GetProfileAsync(userId)));
        logger.LogInformation("Sessions revoked for profile {ProfileId}.", userId);
    }

    private static void Ensure(IdentityResult result)
    {
        if (!result.Succeeded) throw new CommunityException(CommunityError.Invalid, string.Join(" ", result.Errors.Select(error => error.Description)));
    }

    public async Task<OwnProfileResponse> SaveAsync(int userId, ProfileRequest request)
    {
        Validate(request);
        var profile = await repository.GetProfileAsync(userId);
        Apply(profile, request);
        await repository.SaveChangesAsync();
        return profile.ToOwnProfile();
    }

    private static void Validate(ProfileRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Location) || request.Hobbies is not { Count: > 0 and <= 8 }
            || !request.Hobbies.All(HobbyCatalog.All.Contains))
            throw new CommunityException(CommunityError.Invalid, "Select 1 to 8 hobbies and enter a valid location.");
    }

    private static void Apply(CommunityProfile profile, ProfileRequest request)
    {
        profile.Name = request.Name.Trim(); profile.Bio = request.Bio.Trim(); profile.Location = request.Location.Trim();
        profile.Latitude = request.Latitude; profile.Longitude = request.Longitude; profile.Hobbies = request.Hobbies.Distinct().ToList();
    }
}