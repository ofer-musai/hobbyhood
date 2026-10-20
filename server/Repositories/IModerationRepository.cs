using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Repositories;

public interface IModerationRepository
{
    Task<bool> SubjectExistsAsync(int? groupId, int? profileId, CancellationToken cancellationToken = default);
    Task<int> CountReportsAsync(int reporterId, DateTime sinceUtc, CancellationToken cancellationToken = default);
    void AddReport(ModerationReport report);
    Task<ModerationReport[]> GetReportsAsync(int afterId, CancellationToken cancellationToken = default);
    Task<ModerationReport?> FindReportAsync(int id, CancellationToken cancellationToken = default);
    Task<CommunityProfile?> FindProfileAsync(int id, CancellationToken cancellationToken = default);
    Task SaveChangesAsync(CancellationToken cancellationToken = default);
}
