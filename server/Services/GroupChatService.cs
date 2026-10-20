using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupChatService(IGroupRepository repository, IProfileRepository profiles, GroupAccess access)
{
    public async Task<MessagePageResponse> GetAsync(int userId, int groupId, int afterId, int beforeId, CancellationToken cancellationToken = default)
    {
        await access.RequireMemberAsync(userId, groupId, cancellationToken);
        if (afterId > 0 && beforeId > 0) throw new CommunityException(CommunityError.Invalid, "Choose one chat cursor.");
        var messages = await repository.GetMessagesAsync(groupId, afterId, beforeId, 51, cancellationToken);
        var page = messages.Take(50).OrderBy(message => message.Id).ToArray();
        var authors = (await profiles.GetProfilesAsync(page.Select(message => message.AuthorId).Distinct())).ToDictionary(profile => profile.Id);
        return new MessagePageResponse(page.Select(message => new MessageResponse(message.Id, authors[message.AuthorId].ToPublicProfile(), message.Text, message.CreatedAtUtc)).ToArray(), messages.Count > 50);
    }

    public Task<MessageResponse> SendAsync(int userId, int groupId, MessageRequest request, CancellationToken cancellationToken = default) => repository.InTransactionAsync(async () =>
    {
        await access.RequireMemberAsync(userId, groupId, cancellationToken);
        if (string.IsNullOrWhiteSpace(request.Text)) throw new CommunityException(CommunityError.Invalid, "Write a message first.");
        if (await repository.CountMessagesAsync(groupId, cancellationToken) >= 10000)
            throw new CommunityException(CommunityError.Conflict, "This group has reached its 10,000-message limit. The owner can explicitly remove old messages to make room; history is never automatically deleted.");
        var message = new GroupMessage { GroupId = groupId, AuthorId = userId, Text = request.Text.Trim() };
        repository.AddMessage(message);
        await repository.SaveChangesAsync(cancellationToken);
        var author = (await profiles.GetProfilesAsync([userId])).Single();
        return new MessageResponse(message.Id, author.ToPublicProfile(), message.Text, message.CreatedAtUtc);
    }, cancellationToken);

    public async Task DeleteAsync(int userId, int groupId, int id, CancellationToken cancellationToken = default) => await repository.InTransactionAsync(async () =>
    {
        var group = await access.RequireMemberAsync(userId, groupId, cancellationToken);
        var message = await repository.FindMessageAsync(groupId, id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        if (message.AuthorId != userId && group.OwnerId != userId) throw new CommunityException(CommunityError.Forbidden);
        repository.RemoveMessage(message);
        return true;
    }, cancellationToken);
}