using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;
using Microsoft.AspNetCore.Identity;

namespace BaseWebApp.Server.Services;

public class ModerationService(IModerationRepository repository, UserManager<CommunityProfile> users, ILogger<ModerationService> logger)
{
    public async Task<IdResponse> ReportAsync(int userId, ReportRequest request, CancellationToken cancellationToken = default)
    {
        if ((request.GroupId is null) == (request.ProfileId is null) || request.Reason.Trim().Length < 10)
            throw new CommunityException(CommunityError.Invalid, "Choose one group or profile and describe the concern in at least 10 characters.");
        if (!await repository.SubjectExistsAsync(request.GroupId, request.ProfileId, cancellationToken))
            throw new CommunityException(CommunityError.NotFound);
        if (await repository.CountReportsAsync(userId, DateTime.UtcNow.Date, cancellationToken) >= 5)
            throw new CommunityException(CommunityError.Conflict, "You can submit up to five reports per day.");
        var report = new ModerationReport { ReporterId = userId, GroupId = request.GroupId, SubjectProfileId = request.ProfileId, Reason = request.Reason.Trim() };
        repository.AddReport(report);
        await repository.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Moderation report {ReportId} submitted by profile {ProfileId}.", report.Id, userId);
        return new IdResponse(report.Id);
    }

    public Task<ModerationReport[]> GetReportsAsync(int afterId, CancellationToken cancellationToken = default) =>
        repository.GetReportsAsync(afterId, cancellationToken);

    public async Task ResolveAsync(int userId, int id, CancellationToken cancellationToken = default)
    {
        var report = await repository.FindReportAsync(id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        report.Resolved = true;
        await repository.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Moderation report {ReportId} resolved by administrator {ProfileId}.", id, userId);
    }

    public async Task SuspendAsync(int userId, int id, SuspendAccountRequest request, CancellationToken cancellationToken = default)
    {
        if (id == userId) throw new CommunityException(CommunityError.Invalid, "Administrators cannot suspend themselves.");
        var account = await repository.FindProfileAsync(id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        account.IsSuspended = request.Suspended;
        var result = await users.UpdateSecurityStampAsync(account);
        if (!result.Succeeded) throw new InvalidOperationException(string.Join(" ", result.Errors.Select(error => error.Description)));
        logger.LogInformation("Profile {SubjectId} suspension set to {Suspended} by administrator {ProfileId}.", id, request.Suspended, userId);
    }
}
