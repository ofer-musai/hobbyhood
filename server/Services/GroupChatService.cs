using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;

namespace BaseWebApp.Server.Services;

public class GroupChatService(IGroupRepository repository, GroupService groups)
{
    public async Task<MessagePageResponse> GetAsync(int userId, int groupId, int afterId, int beforeId)
    {
        await groups.RequireMemberAsync(userId, groupId);
        if (afterId > 0 && beforeId > 0) throw new CommunityException(CommunityError.Invalid, "Choose one chat cursor.");
        var messages = await repository.GetMessagesAsync(groupId, afterId, beforeId, 51);
        var page = messages.Take(50).OrderBy(message => message.Id).ToArray();
        var authors = (await repository.GetProfilesAsync(page.Select(message => message.AuthorId).Distinct())).ToDictionary(profile => profile.Id);
        return new MessagePageResponse(page.Select(message => new MessageResponse(message.Id, ProfileService.PublicProfile(authors[message.AuthorId]), message.Text, message.CreatedAtUtc)).ToArray(), messages.Count > 50);
    }

    public Task<MessageResponse> SendAsync(int userId, int groupId, MessageRequest request) => repository.InTransactionAsync(async () =>
    {
        await groups.RequireMemberAsync(userId, groupId);
        if (string.IsNullOrWhiteSpace(request.Text)) throw new CommunityException(CommunityError.Invalid, "Write a message first.");
        var message = new GroupMessage { GroupId = groupId, AuthorId = userId, Text = request.Text.Trim() };
        repository.AddMessage(message);
        await repository.SaveChangesAsync();
        var author = (await repository.GetProfilesAsync([userId])).Single();
        return new MessageResponse(message.Id, ProfileService.PublicProfile(author), message.Text, message.CreatedAtUtc);
    });

    public async Task DeleteAsync(int userId, int groupId, int id) => await repository.InTransactionAsync(async () =>
    {
        var group = await groups.RequireMemberAsync(userId, groupId);
        var message = await repository.FindMessageAsync(groupId, id) ?? throw new CommunityException(CommunityError.NotFound);
        if (message.AuthorId != userId && group.OwnerId != userId) throw new CommunityException(CommunityError.Forbidden);
        repository.RemoveMessage(message);
        return true;
    });
}