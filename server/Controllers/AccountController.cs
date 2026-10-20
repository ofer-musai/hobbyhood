using System.Security.Claims;
using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.InfrastructureServices;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Identity;
using BaseWebApp.Server.Models;

namespace BaseWebApp.Server.Controllers;

/// <summary>Handles authentication, profile settings, account data export, and password-confirmed account deletion.</summary>
[ApiController, Route("api/community"), Authorize]
public class AccountController(ProfileService profiles, UserManager<CommunityProfile> users, IWebHostEnvironment environment) : ControllerBase
{
    private int UserId => User.GetUserId();

    [AllowAnonymous, HttpGet("hobbies")]
    public IActionResult Hobbies() => Ok(profiles.Hobbies);

    [HttpGet("me")]
    public async Task<IActionResult> Me() => Ok(await profiles.GetAsync(UserId));

    [HttpPut("me")]
    public async Task<IActionResult> Save(ProfileRequest request) => Ok(await profiles.SaveAsync(UserId, request));

    [EnableRateLimiting("auth"), HttpGet("me/export")]
    public async Task<IActionResult> Export(CancellationToken cancellationToken)
    {
        var data = await profiles.ExportAsync(UserId, cancellationToken);
        Response.Headers.ContentDisposition = "attachment; filename=\"hobbyhood-account.json\"";
        return Ok(data);
    }

    [EnableRateLimiting("auth"), HttpDelete("me")]
    public async Task<IActionResult> Delete(DeleteAccountRequest request, CancellationToken cancellationToken)
    {
        await profiles.DeleteAsync(UserId, request, cancellationToken);
        await HttpContext.SignOutAsync();
        return NoContent();
    }

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request) => await SignIn(await profiles.LoginAsync(request));

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        var profile = await profiles.RegisterAsync(request, cancellationToken);
        return profile is null ? Accepted(new { message = "If registration is available for this email, a verification email has been sent." }) : await SignIn(profile);
    }

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("verification-email")]
    public async Task<IActionResult> VerificationEmail(EmailRequest request, CancellationToken cancellationToken)
    {
        await profiles.RequestEmailAsync(request.Email, false, cancellationToken);
        return Accepted(new { message = "If this account needs verification, an email has been sent." });
    }

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("verify-email")]
    public async Task<IActionResult> VerifyEmail(VerifyEmailRequest request)
    {
        await profiles.ConfirmEmailAsync(request.Email, request.Token);
        return Ok(new { message = "Email verified. You can now sign in." });
    }

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(EmailRequest request, CancellationToken cancellationToken)
    {
        await profiles.RequestEmailAsync(request.Email, true, cancellationToken);
        return Accepted(new { message = "If this account is eligible, a password reset email has been sent." });
    }

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request)
    {
        await profiles.ResetPasswordAsync(request.Email, request.Token, request.NewPassword);
        return Ok(new { message = "Password reset. Sign in with your new password." });
    }

    [EnableRateLimiting("auth"), HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        await profiles.ChangePasswordAsync(UserId, request.CurrentPassword, request.NewPassword);
        await HttpContext.SignOutAsync();
        return Ok(new { message = "Password changed. Sign in again." });
    }

    [HttpPost("revoke-sessions")]
    public async Task<IActionResult> RevokeSessions()
    {
        await profiles.RevokeSessionsAsync(UserId);
        await HttpContext.SignOutAsync();
        return NoContent();
    }

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("demo")]
    public async Task<IActionResult> Demo() => environment.IsDevelopment() ? await SignIn(await profiles.DemoAsync()) : NotFound();

    [HttpPost("logout")]
    public async Task<IActionResult> Logout() { await HttpContext.SignOutAsync(); return NoContent(); }

    private async Task<IActionResult> SignIn(OwnProfileResponse profile)
    {
        var account = await users.FindByIdAsync(profile.Id.ToString()) ?? throw new CommunityException(CommunityError.Unauthorized);
        var identity = new ClaimsIdentity([
            new Claim(ClaimTypes.NameIdentifier, profile.Id.ToString()),
            new Claim("security_stamp", account.SecurityStamp),
            new Claim(ClaimTypes.Role, account.IsAdministrator ? "Administrator" : "Member")
        ], CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
        return Ok(profile);
    }
}