using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Repositories;

public class ModerationRepository(CommunityDbContext db) : IModerationRepository
{
    public Task<bool> SubjectExistsAsync(int? groupId, int? profileId, CancellationToken cancellationToken = default) =>
        groupId is { } group
            ? db.Groups.AnyAsync(item => item.Id == group, cancellationToken)
            : db.Profiles.AnyAsync(item => item.Id == profileId, cancellationToken);

    public Task<int> CountReportsAsync(int reporterId, DateTime sinceUtc, CancellationToken cancellationToken = default) =>
        db.Reports.CountAsync(report => report.ReporterId == reporterId && report.CreatedAtUtc >= sinceUtc, cancellationToken);

    public void AddReport(ModerationReport report) => db.Reports.Add(report);

    public Task<ModerationReport[]> GetReportsAsync(int afterId, CancellationToken cancellationToken = default) =>
        db.Reports.AsNoTracking().Where(report => !report.Resolved && report.Id > afterId).OrderBy(report => report.Id).Take(50).ToArrayAsync(cancellationToken);

    public Task<ModerationReport?> FindReportAsync(int id, CancellationToken cancellationToken = default) =>
        db.Reports.SingleOrDefaultAsync(report => report.Id == id, cancellationToken);

    public Task<CommunityProfile?> FindProfileAsync(int id, CancellationToken cancellationToken = default) =>
        db.Profiles.SingleOrDefaultAsync(profile => profile.Id == id, cancellationToken);

    public async Task SaveChangesAsync(CancellationToken cancellationToken = default) => await db.SaveChangesAsync(cancellationToken);
}
