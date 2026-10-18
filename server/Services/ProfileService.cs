using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;
using Microsoft.AspNetCore.Identity;

namespace BaseWebApp.Server.Services;

public class ProfileService(IProfileRepository repository)
{
    public IReadOnlyList<string> Hobbies => HobbyCatalog.All;

    public async Task<OwnProfileResponse> GetAsync(int userId) => OwnProfile(await repository.GetProfileAsync(userId));

    public async Task<OwnProfileResponse> LoginAsync(LoginRequest request)
    {
        var profile = await repository.FindProfileByEmailAsync(request.Email.Trim().ToLowerInvariant());
        if (profile is null || new PasswordHasher<CommunityProfile>().VerifyHashedPassword(profile, profile.PasswordHash, request.Password) == PasswordVerificationResult.Failed)
            throw new CommunityException(CommunityError.Unauthorized, "Email or password is incorrect.");
        return OwnProfile(profile);
    }

    public async Task<OwnProfileResponse> DemoAsync()
    {
        var profile = await repository.FindProfileByEmailAsync("alex@hobbyhood.demo");
        return profile is null ? throw new CommunityException(CommunityError.NotFound) : OwnProfile(profile);
    }

    public async Task<OwnProfileResponse> RegisterAsync(RegisterRequest request)
    {
        Validate(request);
        var email = request.Email.Trim().ToLowerInvariant();
        if (await repository.FindProfileByEmailAsync(email) is not null)
            throw new CommunityException(CommunityError.Conflict, "An account with this email already exists.");
        var profile = new CommunityProfile { Email = email };
        Apply(profile, request);
        profile.PasswordHash = new PasswordHasher<CommunityProfile>().HashPassword(profile, request.Password);
        if (!await repository.TryAddProfileAsync(profile))
            throw new CommunityException(CommunityError.Conflict, "An account with this email already exists.");
        return OwnProfile(profile);
    }

    public async Task<OwnProfileResponse> SaveAsync(int userId, ProfileRequest request)
    {
        Validate(request);
        var profile = await repository.GetProfileAsync(userId);
        Apply(profile, request);
        await repository.SaveChangesAsync();
        return OwnProfile(profile);
    }

    internal static PublicProfileResponse PublicProfile(CommunityProfile profile) => new(profile.Id, profile.Name, profile.Bio, profile.Location,
        profile.Avatar, profile.Hobbies, Math.Round(profile.Latitude, 3), Math.Round(profile.Longitude, 3));

    private static OwnProfileResponse OwnProfile(CommunityProfile profile) => new(profile.Id, profile.Name, profile.Email, profile.Bio,
        profile.Location, profile.Avatar, profile.Hobbies, profile.Latitude, profile.Longitude);

    private static void Validate(ProfileRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || string.IsNullOrWhiteSpace(request.Location) || request.Hobbies is not { Count: > 0 and <= 8 }
            || !request.Hobbies.All(HobbyCatalog.All.Contains) || !double.IsFinite(request.Latitude) || !double.IsFinite(request.Longitude))
            throw new CommunityException(CommunityError.Invalid, "Select 1 to 8 hobbies and enter a valid location.");
    }

    private static void Apply(CommunityProfile profile, ProfileRequest request)
    {
        profile.Name = request.Name.Trim(); profile.Bio = request.Bio.Trim(); profile.Location = request.Location.Trim();
        profile.Latitude = request.Latitude; profile.Longitude = request.Longitude; profile.Hobbies = request.Hobbies.Distinct().ToList();
    }
}