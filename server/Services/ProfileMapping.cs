using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Services;

public static class ProfileMapping
{
    // Rounded coordinates keep other members' exact locations private.
    public static PublicProfileResponse ToPublicProfile(this CommunityProfile profile) => new(profile.Id, profile.Name, profile.Bio, profile.Location,
        profile.Avatar, profile.Hobbies, Math.Round(profile.Latitude, 3), Math.Round(profile.Longitude, 3));

    public static OwnProfileResponse ToOwnProfile(this CommunityProfile profile) => new(profile.Id, profile.Name, profile.Email, profile.Bio,
        profile.Location, profile.Avatar, profile.Hobbies, profile.Latitude, profile.Longitude);
}
