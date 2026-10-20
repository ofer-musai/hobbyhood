using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Data;
using BaseWebApp.Server.Infrastructure;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Controllers;

[ApiController, Route("api/community"), Authorize]
public class SafetyController(CommunityDbContext db, UserManager<CommunityProfile> users, ILogger<SafetyController> logger) : ControllerBase
{
    private int UserId => User.GetUserId();

    [EnableRateLimiting("auth"), HttpPost("reports")]
    public async Task<IActionResult> Report(ReportRequest request, CancellationToken cancellationToken)
    {
        if ((request.GroupId is null) == (request.ProfileId is null) || request.Reason.Trim().Length < 10)
            throw new CommunityException(CommunityError.Invalid, "Choose one group or profile and describe the concern in at least 10 characters.");
        if (request.GroupId is { } group && !await db.Groups.AnyAsync(item => item.Id == group, cancellationToken)
            || request.ProfileId is { } person && !await db.Profiles.AnyAsync(item => item.Id == person, cancellationToken))
            throw new CommunityException(CommunityError.NotFound);
        var today = DateTime.UtcNow.Date;
        if (await db.Reports.CountAsync(report => report.ReporterId == UserId && report.CreatedAtUtc >= today, cancellationToken) >= 5)
            throw new CommunityException(CommunityError.Conflict, "You can submit up to five reports per day.");
        var report = new ModerationReport { ReporterId = UserId, GroupId = request.GroupId, SubjectProfileId = request.ProfileId, Reason = request.Reason.Trim() };
        db.Reports.Add(report);
        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Moderation report {ReportId} submitted by profile {ProfileId}.", report.Id, UserId);
        return Ok(new IdResponse(report.Id));
    }

    [Authorize(Roles = "Administrator"), HttpGet("admin/reports")]
    public async Task<IActionResult> Reports([FromQuery, System.ComponentModel.DataAnnotations.Range(0, int.MaxValue)] int afterId = 0, CancellationToken cancellationToken = default) =>
        Ok(await db.Reports.AsNoTracking().Where(report => !report.Resolved && report.Id > afterId).OrderBy(report => report.Id).Take(50).ToArrayAsync(cancellationToken));

    [Authorize(Roles = "Administrator"), HttpPost("admin/reports/{id:int}/resolve")]
    public async Task<IActionResult> Resolve(int id, CancellationToken cancellationToken)
    {
        var report = await db.Reports.SingleOrDefaultAsync(item => item.Id == id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        report.Resolved = true;
        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Moderation report {ReportId} resolved by administrator {ProfileId}.", id, UserId);
        return NoContent();
    }

    [Authorize(Roles = "Administrator"), HttpPost("admin/profiles/{id:int}/suspend")]
    public async Task<IActionResult> Suspend(int id, SuspendAccountRequest request, CancellationToken cancellationToken)
    {
        if (id == UserId) throw new CommunityException(CommunityError.Invalid, "Administrators cannot suspend themselves.");
        var account = await db.Profiles.SingleOrDefaultAsync(item => item.Id == id, cancellationToken) ?? throw new CommunityException(CommunityError.NotFound);
        account.IsSuspended = request.Suspended;
        var result = await users.UpdateSecurityStampAsync(account);
        if (!result.Succeeded) throw new InvalidOperationException(string.Join(" ", result.Errors.Select(error => error.Description)));
        logger.LogInformation("Profile {SubjectId} suspension set to {Suspended} by administrator {ProfileId}.", id, request.Suspended, UserId);
        return NoContent();
    }

    [EnableRateLimiting("auth"), HttpGet("me/export")]
    public async Task<IActionResult> Export(CancellationToken cancellationToken)
    {
        var account = await db.Profiles.AsNoTracking().SingleAsync(profile => profile.Id == UserId, cancellationToken);
        Response.Headers.ContentDisposition = "attachment; filename=\"hobbyhood-account.json\"";
        return Ok(new
        {
            profile = account.ToOwnProfile(),
            groups = db.Groups.AsNoTracking().Where(group => group.OwnerId == UserId).AsAsyncEnumerable(),
            memberships = db.Memberships.AsNoTracking().Where(member => member.ProfileId == UserId).AsAsyncEnumerable(),
            proposals = db.GroupMeetups.AsNoTracking().Where(meeting => meeting.ProposedById == UserId).AsAsyncEnumerable(),
            rsvps = db.Rsvps.AsNoTracking().Where(rsvp => rsvp.ProfileId == UserId).AsAsyncEnumerable(),
            messages = db.Messages.AsNoTracking().Where(message => message.AuthorId == UserId).AsAsyncEnumerable(),
            reports = db.Reports.AsNoTracking().Where(report => report.ReporterId == UserId).AsAsyncEnumerable()
        });
    }

    [EnableRateLimiting("auth"), HttpDelete("me")]
    public async Task<IActionResult> Delete(DeleteAccountRequest request, CancellationToken cancellationToken)
    {
        var account = await db.Profiles.SingleAsync(profile => profile.Id == UserId, cancellationToken);
        if (await users.IsLockedOutAsync(account)) throw new CommunityException(CommunityError.Unauthorized, "This account is temporarily locked.");
        if (!await users.CheckPasswordAsync(account, request.Password))
        {
            await users.AccessFailedAsync(account);
            throw new CommunityException(CommunityError.Unauthorized, "Password is incorrect.");
        }
        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        await db.Groups.Where(group => group.OwnerId == UserId).ExecuteDeleteAsync(cancellationToken);
        await db.GroupMeetups.Where(meeting => meeting.ProposedById == UserId).ExecuteDeleteAsync(cancellationToken);
        await db.Messages.Where(message => message.AuthorId == UserId).ExecuteDeleteAsync(cancellationToken);
        await db.Rsvps.Where(rsvp => rsvp.ProfileId == UserId).ExecuteDeleteAsync(cancellationToken);
        await db.Memberships.Where(member => member.ProfileId == UserId).ExecuteDeleteAsync(cancellationToken);
        await db.Reports.Where(report => report.ReporterId == UserId).ExecuteDeleteAsync(cancellationToken);
        db.Profiles.Remove(account);
        await db.SaveChangesAsync(cancellationToken);
        await transaction.CommitAsync(cancellationToken);
        await HttpContext.SignOutAsync();
        logger.LogInformation("Account deleted for profile {ProfileId}.", UserId);
        return NoContent();
    }
}
