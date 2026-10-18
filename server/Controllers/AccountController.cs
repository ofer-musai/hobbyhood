using System.Security.Claims;
using BaseWebApp.Server.Contracts;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BaseWebApp.Server.Controllers;

[ApiController, Route("api/community"), Authorize]
public class AccountController(ProfileService profiles, IWebHostEnvironment environment) : ControllerBase
{
    private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    [AllowAnonymous, HttpGet("hobbies")]
    public IActionResult Hobbies() => Ok(profiles.Hobbies);

    [HttpGet("me")]
    public async Task<IActionResult> Me() => Ok(await profiles.GetAsync(UserId));

    [HttpPut("me")]
    public async Task<IActionResult> Save(ProfileRequest request) => Ok(await profiles.SaveAsync(UserId, request));

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request) => await SignIn(await profiles.LoginAsync(request));

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request) => await SignIn(await profiles.RegisterAsync(request));

    [AllowAnonymous, EnableRateLimiting("auth"), HttpPost("demo")]
    public async Task<IActionResult> Demo() => environment.IsDevelopment() ? await SignIn(await profiles.DemoAsync()) : NotFound();

    [HttpPost("logout")]
    public async Task<IActionResult> Logout() { await HttpContext.SignOutAsync(); return NoContent(); }

    private async Task<IActionResult> SignIn(OwnProfileResponse profile)
    {
        var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, profile.Id.ToString())], CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
        return Ok(profile);
    }
}