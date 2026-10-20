using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupAccess(IGroupRepository repository)
{
    public async Task<HobbyGroup> RequireGroupAsync(int id, CancellationToken cancellationToken = default) => await repository.FindGroupAsync(id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);

    public async Task<HobbyGroup> RequireMemberAsync(int userId, int id, CancellationToken cancellationToken = default)
    {
        var group = await RequireGroupAsync(id, cancellationToken);
        if (group.OwnerId != userId && (await repository.FindMembershipAsync(id, userId, cancellationToken))?.Status != MembershipStatus.Member)
            throw new CommunityException(CommunityError.Forbidden, "Only approved group members can access this.");
        return group;
    }

    public async Task<HobbyGroup> RequireOwnerAsync(int userId, int id, CancellationToken cancellationToken = default)
    {
        var group = await RequireGroupAsync(id, cancellationToken);
        if (group.OwnerId != userId) throw new CommunityException(CommunityError.Forbidden, "Only the group owner can do this.");
        return group;
    }
}
