using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Services;

public static class ProfileMapping
{
    public static PublicProfileResponse ToPublicProfile(this CommunityProfile profile) => new(profile.Id, profile.Name, profile.Bio, profile.Location,
        profile.Avatar, profile.Hobbies);

    public static OwnProfileResponse ToOwnProfile(this CommunityProfile profile) => new(profile.Id, profile.Name, profile.Email, profile.Bio,
        profile.Location, profile.Avatar, profile.Hobbies, profile.Latitude, profile.Longitude, profile.IsAdministrator);
}
