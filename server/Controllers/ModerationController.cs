using System.ComponentModel.DataAnnotations;
using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.InfrastructureServices;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BaseWebApp.Server.Controllers;

/// <summary>Handles community reports and administrator report resolution and account suspension.</summary>
[ApiController, Route("api/community"), Authorize]
public class ModerationController(ModerationService moderation) : ControllerBase
{
    private int UserId => User.GetUserId();

    [EnableRateLimiting("auth"), HttpPost("reports")]
    public async Task<IActionResult> Report(ReportRequest request, CancellationToken cancellationToken) =>
        Ok(await moderation.ReportAsync(UserId, request, cancellationToken));

    [Authorize(Roles = "Administrator"), HttpGet("admin/reports")]
    public async Task<IActionResult> Reports([FromQuery, Range(0, int.MaxValue)] int afterId = 0, CancellationToken cancellationToken = default) =>
        Ok(await moderation.GetReportsAsync(afterId, cancellationToken));

    [Authorize(Roles = "Administrator"), HttpPost("admin/reports/{id:int}/resolve")]
    public async Task<IActionResult> Resolve(int id, CancellationToken cancellationToken)
    {
        await moderation.ResolveAsync(UserId, id, cancellationToken);
        return NoContent();
    }

    [Authorize(Roles = "Administrator"), HttpPost("admin/profiles/{id:int}/suspend")]
    public async Task<IActionResult> Suspend(int id, SuspendAccountRequest request, CancellationToken cancellationToken)
    {
        await moderation.SuspendAsync(UserId, id, request, cancellationToken);
        return NoContent();
    }
}
