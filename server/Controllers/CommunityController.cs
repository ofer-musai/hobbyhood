using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using BaseWebApp.Server.Data;
using BaseWebApp.Server.Models;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.RateLimiting;

namespace BaseWebApp.Server.Controllers;

[ApiController]
[Route("api/community")]
[Authorize]
public class CommunityController(CommunityDbContext db, IWebHostEnvironment environment) : ControllerBase
{
    private int UserId => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
    private static object PublicProfile(CommunityProfile profile) => new
    {
        profile.Id, profile.Name, profile.Bio, profile.Location, profile.Avatar, profile.Hobbies,
        Latitude = Math.Round(profile.Latitude, 3), Longitude = Math.Round(profile.Longitude, 3)
    };
    private static object OwnProfile(CommunityProfile profile) => new
    {
        profile.Id, profile.Name, profile.Email, profile.Bio, profile.Location,
        profile.Avatar, profile.Hobbies, profile.Latitude, profile.Longitude
    };

    [AllowAnonymous]
    [HttpGet("hobbies")]
    public IActionResult Hobbies() => Ok(CommunitySeed.Hobbies);

    [HttpGet("me")]
    public async Task<IActionResult> Me() => Ok(OwnProfile(await db.Profiles.SingleAsync(profile => profile.Id == UserId)));

    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var profile = await db.Profiles.SingleOrDefaultAsync(profile => profile.Email == request.Email.Trim().ToLowerInvariant());
        if (profile is null || new PasswordHasher<CommunityProfile>().VerifyHashedPassword(profile, profile.PasswordHash, request.Password) == PasswordVerificationResult.Failed)
            return Unauthorized(new { message = "Email or password is incorrect." });
        await SignIn(profile);
        return Ok(OwnProfile(profile));
    }

    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [HttpPost("demo")]
    public async Task<IActionResult> Demo()
    {
        if (!environment.IsDevelopment()) return NotFound();
        var profile = await db.Profiles.SingleAsync(profile => profile.Email == "alex@hobbyhood.demo");
        await SignIn(profile);
        return Ok(OwnProfile(profile));
    }

    [AllowAnonymous]
    [EnableRateLimiting("auth")]
    [HttpPost("register")]
    public async Task<IActionResult> Register(RegisterRequest request)
    {
        if (!ValidProfile(request)) return BadRequest(new { message = "Select 1 to 8 hobbies and enter a valid location." });
        var email = request.Email.Trim().ToLowerInvariant();
        if (await db.Profiles.AnyAsync(profile => profile.Email == email)) return Conflict(new { message = "An account with this email already exists." });
        var profile = new CommunityProfile { Email = email };
        UpdateProfile(profile, request);
        profile.PasswordHash = new PasswordHasher<CommunityProfile>().HashPassword(profile, request.Password);
        db.Profiles.Add(profile);
        try { await db.SaveChangesAsync(); }
        catch (DbUpdateException) { return Conflict(new { message = "An account with this email already exists." }); }
        await SignIn(profile);
        return Ok(OwnProfile(profile));
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync();
        return NoContent();
    }

    [HttpPut("me")]
    public async Task<IActionResult> Save(ProfileRequest request)
    {
        if (!ValidProfile(request)) return BadRequest(new { message = "Select 1 to 8 hobbies and enter a valid location." });
        var profile = await db.Profiles.SingleAsync(profile => profile.Id == UserId);
        UpdateProfile(profile, request);
        await db.SaveChangesAsync();
        return Ok(OwnProfile(profile));
    }

    [HttpGet("people")]
    public async Task<IActionResult> People([FromQuery] string? search, [FromQuery] string? hobby, [FromQuery, Range(1, 100)] double radius = 10, [FromQuery] string sort = "recommended")
    {
        var current = await db.Profiles.AsNoTracking().SingleAsync(profile => profile.Id == UserId);
        var profiles = await db.Profiles.AsNoTracking().Where(profile => profile.Id != UserId).ToListAsync();
        var connections = await db.Connections.AsNoTracking().Where(connection => connection.SenderId == UserId || connection.RecipientId == UserId).ToListAsync();
        var people = profiles.Select(profile => new
        {
            Profile = PublicProfile(profile),
            Distance = Math.Round(Distance(current.Latitude, current.Longitude, profile.Latitude, profile.Longitude), 1),
            SharedHobbies = profile.Hobbies.Intersect(current.Hobbies).ToArray(),
            Connection = connections.FirstOrDefault(connection => connection.SenderId == profile.Id || connection.RecipientId == profile.Id),
            Person = profile
        }).Where(person => person.Distance <= radius && person.SharedHobbies.Length > 0
            && (string.IsNullOrEmpty(hobby) || person.Person.Hobbies.Contains(hobby))
            && (string.IsNullOrWhiteSpace(search) || $"{person.Person.Name} {person.Person.Bio} {string.Join(' ', person.Person.Hobbies)}".Contains(search, StringComparison.OrdinalIgnoreCase)));
        people = sort == "distance" ? people.OrderBy(person => person.Distance) : people.OrderByDescending(person => person.SharedHobbies.Length).ThenBy(person => person.Distance);
        return Ok(people.Select(person => new { person.Profile, person.Distance, person.SharedHobbies, ConnectionStatus = person.Connection?.Status, Incoming = person.Connection?.RecipientId == UserId }));
    }

    [HttpGet("connections")]
    public async Task<IActionResult> Connections()
    {
        var connections = await db.Connections.AsNoTracking().Where(connection => connection.SenderId == UserId || connection.RecipientId == UserId).ToListAsync();
        var ids = connections.Select(connection => connection.SenderId == UserId ? connection.RecipientId : connection.SenderId).ToArray();
        var profiles = await db.Profiles.AsNoTracking().Where(profile => ids.Contains(profile.Id)).ToListAsync();
        return Ok(connections.Select(connection => new { Profile = PublicProfile(profiles.Single(profile => profile.Id == (connection.SenderId == UserId ? connection.RecipientId : connection.SenderId))), connection.Status, Incoming = connection.RecipientId == UserId }));
    }

    [HttpPost("connections/{personId:int}")]
    public async Task<IActionResult> Connect(int personId)
    {
        if (personId == UserId || !await db.Profiles.AnyAsync(profile => profile.Id == personId)) return BadRequest();
        await using var transaction = await db.Database.BeginTransactionAsync();
        var connection = await db.Connections.FirstOrDefaultAsync(connection =>
            (connection.SenderId == UserId && connection.RecipientId == personId) || (connection.RecipientId == UserId && connection.SenderId == personId));
        if (connection is null) db.Connections.Add(new CommunityConnection { SenderId = UserId, RecipientId = personId });
        else if (connection.RecipientId == UserId) connection.Status = "accepted";
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return Ok(new { status = connection?.Status ?? "pending" });
    }

    [HttpDelete("connections/{personId:int}")]
    public async Task<IActionResult> Disconnect(int personId)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        await db.Meetups.Where(meetup => ((meetup.OrganizerId == UserId && meetup.PartnerId == personId) || (meetup.PartnerId == UserId && meetup.OrganizerId == personId))
            && (meetup.Status == "pending" || meetup.Status == "confirmed"))
            .ExecuteUpdateAsync(setters => setters.SetProperty(meetup => meetup.Status, "cancelled").SetProperty(meetup => meetup.Revision, meetup => meetup.Revision + 1));
        await db.Connections.Where(connection => (connection.SenderId == UserId && connection.RecipientId == personId) || (connection.RecipientId == UserId && connection.SenderId == personId)).ExecuteDeleteAsync();
        await transaction.CommitAsync();
        return NoContent();
    }

    [HttpGet("meetups")]
    public async Task<IActionResult> Meetups()
    {
        var meetups = await db.Meetups.AsNoTracking().Where(meetup => meetup.OrganizerId == UserId || meetup.PartnerId == UserId)
            .OrderBy(meetup => meetup.StartsAtUtc).ToListAsync();
        var partnerIds = meetups.Select(meetup => meetup.OrganizerId == UserId ? meetup.PartnerId : meetup.OrganizerId).Distinct().ToArray();
        var partners = await db.Profiles.AsNoTracking().Where(profile => partnerIds.Contains(profile.Id)).ToDictionaryAsync(profile => profile.Id);
        return Ok(meetups.Select(meetup => new
        {
            meetup.Id, meetup.Hobby, meetup.Place, meetup.Notes, meetup.StartsAtUtc, meetup.DurationMinutes, meetup.Status, meetup.Revision,
            AwaitingYourResponse = meetup.Status == "pending" && meetup.ProposedById != UserId,
            Partner = PublicProfile(partners[meetup.OrganizerId == UserId ? meetup.PartnerId : meetup.OrganizerId])
        }));
    }

    [HttpPost("meetups")]
    public async Task<IActionResult> ProposeMeetup(MeetupRequest request)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var validation = await ValidateMeetup(request.PartnerId, request);
        if (validation is not null) return validation;
        var meetup = new CommunityMeetup { OrganizerId = UserId, PartnerId = request.PartnerId, ProposedById = UserId };
        ApplyProposal(meetup, request);
        db.Meetups.Add(meetup);
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return Ok(new { meetup.Id });
    }

    [HttpPost("meetups/{id:int}/respond")]
    public async Task<IActionResult> RespondToMeetup(int id, MeetupResponse request)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var meetup = await db.Meetups.SingleOrDefaultAsync(meetup => meetup.Id == id && (meetup.OrganizerId == UserId || meetup.PartnerId == UserId));
        if (meetup is null) return NotFound();
        if (meetup.Revision != request.Revision) return Conflict(new { message = "This plan has changed. Refresh and review the latest proposal." });
        if (meetup.Status is "declined" or "cancelled" || meetup.StartsAtUtc <= DateTime.UtcNow)
            return Conflict(new { message = "This plan is no longer available." });
        if (request.Action == "cancel") meetup.Status = "cancelled";
        else
        {
            if (meetup.Status != "pending" || meetup.ProposedById == UserId) return Conflict(new { message = "Only the other person can respond to this proposal." });
            if (request.Action == "accept")
            {
                var partnerId = meetup.OrganizerId == UserId ? meetup.PartnerId : meetup.OrganizerId;
                if (!await AreConnected(partnerId)) return Conflict(new { message = "You need an accepted connection to confirm a plan." });
                if (await HasScheduleConflict(partnerId, meetup.StartsAtUtc, meetup.DurationMinutes, meetup.Id))
                    return Conflict(new { message = "One of you already has a confirmed plan at this time. Propose another time." });
                meetup.Status = "confirmed";
            }
            else if (request.Action == "decline") meetup.Status = "declined";
            else return BadRequest(new { message = "Choose accept, decline, or cancel." });
        }
        meetup.Revision++;
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return Ok(new { meetup.Status });
    }

    [HttpPut("meetups/{id:int}")]
    public async Task<IActionResult> CounterMeetup(int id, CounterMeetupRequest request)
    {
        await using var transaction = await db.Database.BeginTransactionAsync();
        var meetup = await db.Meetups.SingleOrDefaultAsync(meetup => meetup.Id == id && (meetup.OrganizerId == UserId || meetup.PartnerId == UserId));
        if (meetup is null) return NotFound();
        if (meetup.Revision != request.Revision || meetup.Status != "pending" || meetup.ProposedById == UserId || meetup.StartsAtUtc <= DateTime.UtcNow)
            return Conflict(new { message = "This proposal has changed or is no longer awaiting your response. Refresh your plans." });
        var partnerId = meetup.OrganizerId == UserId ? meetup.PartnerId : meetup.OrganizerId;
        var validation = await ValidateMeetup(partnerId, request, meetup.Id);
        if (validation is not null) return validation;
        ApplyProposal(meetup, request);
        meetup.ProposedById = UserId;
        meetup.Revision++;
        await db.SaveChangesAsync();
        await transaction.CommitAsync();
        return Ok(new { meetup.Id });
    }

    private Task<bool> AreConnected(int partnerId) => db.Connections.AnyAsync(connection => connection.Status == "accepted" &&
        ((connection.SenderId == UserId && connection.RecipientId == partnerId) || (connection.RecipientId == UserId && connection.SenderId == partnerId)));

    private async Task<IActionResult?> ValidateMeetup(int partnerId, MeetupDetails request, int excludedId = 0)
    {
        if (!await AreConnected(partnerId)) return BadRequest(new { message = "You can only plan activities with accepted connections." });
        if (string.IsNullOrWhiteSpace(request.Place) || request.StartsAt <= DateTimeOffset.UtcNow || request.StartsAt > DateTimeOffset.UtcNow.AddYears(1))
            return BadRequest(new { message = "Choose a meeting place and a future time within the next year." });
        var profiles = await db.Profiles.Where(profile => profile.Id == UserId || profile.Id == partnerId).ToListAsync();
        if (profiles.Count != 2 || !profiles.All(profile => profile.Hobbies.Contains(request.Hobby)))
            return BadRequest(new { message = "Choose a hobby you both share." });
        if (await HasScheduleConflict(partnerId, request.StartsAt.UtcDateTime, request.DurationMinutes, excludedId))
            return Conflict(new { message = "One of you already has a confirmed plan at this time. Choose another time." });
        return null;
    }

    private async Task<bool> HasScheduleConflict(int partnerId, DateTime start, int duration, int excludedId)
    {
        var end = start.AddMinutes(duration);
        var plans = await db.Meetups.AsNoTracking().Where(meetup => meetup.Id != excludedId && meetup.Status == "confirmed"
            && (meetup.OrganizerId == UserId || meetup.PartnerId == UserId || meetup.OrganizerId == partnerId || meetup.PartnerId == partnerId)
            && meetup.StartsAtUtc < end).ToListAsync();
        return plans.Any(meetup => meetup.StartsAtUtc.AddMinutes(meetup.DurationMinutes) > start);
    }

    private static void ApplyProposal(CommunityMeetup meetup, MeetupDetails request)
    {
        meetup.Hobby = request.Hobby; meetup.Place = request.Place.Trim(); meetup.Notes = request.Notes.Trim();
        meetup.StartsAtUtc = request.StartsAt.UtcDateTime; meetup.DurationMinutes = request.DurationMinutes;
    }

    private async Task SignIn(CommunityProfile profile)
    {
        var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, profile.Id.ToString())], CookieAuthenticationDefaults.AuthenticationScheme);
        await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
    }

    private static bool ValidProfile(ProfileRequest request) => !string.IsNullOrWhiteSpace(request.Name)
        && !string.IsNullOrWhiteSpace(request.Location) && request.Hobbies is { Count: > 0 and <= 8 }
        && request.Hobbies.All(CommunitySeed.Hobbies.Contains) && double.IsFinite(request.Latitude) && double.IsFinite(request.Longitude);

    private static void UpdateProfile(CommunityProfile profile, ProfileRequest request)
    {
        profile.Name = request.Name.Trim(); profile.Bio = request.Bio.Trim(); profile.Location = request.Location.Trim();
        profile.Latitude = request.Latitude; profile.Longitude = request.Longitude; profile.Hobbies = request.Hobbies.Distinct().ToList();
    }

    private static double Distance(double latitude, double longitude, double otherLatitude, double otherLongitude)
    {
        var deltaLatitude = (otherLatitude - latitude) * Math.PI / 180;
        var deltaLongitude = (otherLongitude - longitude) * Math.PI / 180;
        var haversine = Math.Pow(Math.Sin(deltaLatitude / 2), 2) + Math.Cos(latitude * Math.PI / 180) * Math.Cos(otherLatitude * Math.PI / 180) * Math.Pow(Math.Sin(deltaLongitude / 2), 2);
        return 6371 * 2 * Math.Asin(Math.Sqrt(Math.Clamp(haversine, 0, 1)));
    }
}

public class LoginRequest
{
    [Required, EmailAddress, MaxLength(254)] public string Email { get; set; } = "";
    [Required, MaxLength(128)] public string Password { get; set; } = "";
}

public class ProfileRequest
{
    [Required, MaxLength(80)] public string Name { get; set; } = "";
    [MaxLength(500)] public string Bio { get; set; } = "";
    [Required, MaxLength(120)] public string Location { get; set; } = "";
    [Range(-90, 90)] public double Latitude { get; set; }
    [Range(-180, 180)] public double Longitude { get; set; }
    [Required] public List<string> Hobbies { get; set; } = [];
}

public class RegisterRequest : ProfileRequest
{
    [Required, EmailAddress, MaxLength(254)] public string Email { get; set; } = "";
    [Required, MinLength(10), MaxLength(128)] public string Password { get; set; } = "";
}

public class MeetupDetails
{
    [Required, MaxLength(40)] public string Hobby { get; set; } = "";
    [Required, MaxLength(160)] public string Place { get; set; } = "";
    [MaxLength(500)] public string Notes { get; set; } = "";
    public DateTimeOffset StartsAt { get; set; }
    [Range(15, 480)] public int DurationMinutes { get; set; } = 60;
}

public class MeetupRequest : MeetupDetails
{
    [Range(1, int.MaxValue)] public int PartnerId { get; set; }
}

public class CounterMeetupRequest : MeetupDetails
{
    [Range(1, int.MaxValue)] public int Revision { get; set; }
}

public class MeetupResponse
{
    [Required] public string Action { get; set; } = "";
    [Range(1, int.MaxValue)] public int Revision { get; set; }
}