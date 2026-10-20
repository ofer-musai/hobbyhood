using System.Security.Claims;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using BaseWebApp.Server.Data;
using BaseWebApp.Server.Filters;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.InfrastructureServices;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddCommunityServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddDbContext<CommunityDbContext>(options =>
            options.UseSqlite(configuration.GetConnectionString("Community") ?? "Data Source=community.db"));
        services.AddSingleton(TimeProvider.System);
        services.AddSingleton<IPasswordHasher<CommunityProfile>, PasswordHasher<CommunityProfile>>();
        services.AddScoped<IProfileRepository, ProfileRepository>();
        services.AddScoped<IGroupRepository, GroupRepository>();
        services.AddScoped<IModerationRepository, ModerationRepository>();
        services.AddScoped<ProfileService>();
        services.AddScoped<ModerationService>();
        services.AddScoped<GroupAccess>();
        services.AddScoped<GroupService>();
        services.AddScoped<GroupMeetupService>();
        services.AddScoped<GroupChatService>();
        services.AddScoped<AccountEmail>();
        services.AddSingleton<IPasswordValidator<CommunityProfile>, CompromisedPasswordValidator>();
        services.AddIdentityCore<CommunityProfile>(options =>
        {
            options.User.RequireUniqueEmail = true;
            options.Password.RequiredLength = 12;
            options.Password.RequireDigit = false;
            options.Password.RequireLowercase = false;
            options.Password.RequireUppercase = false;
            options.Password.RequireNonAlphanumeric = false;
            options.Lockout.MaxFailedAccessAttempts = 5;
            options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
        }).AddUserStore<CommunityUserStore>().AddDefaultTokenProviders();
        services.Configure<DataProtectionTokenProviderOptions>(options => options.TokenLifespan = TimeSpan.FromHours(1));
        services.AddControllers(options => options.Filters.Add<CommunityExceptionFilter>())
            .AddJsonOptions(options => options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(EnumNames.Policy, allowIntegerValues: false)));
        return services;
    }

    public static IServiceCollection AddCommunityAuthentication(this IServiceCollection services)
    {
        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme).AddCookie(options =>
        {
            options.Cookie.Name = "hobbyhood.session";
            options.Cookie.HttpOnly = true;
            options.Cookie.SameSite = SameSiteMode.Strict;
            options.Cookie.SecurePolicy = CookieSecurePolicy.SameAsRequest;
            options.ExpireTimeSpan = TimeSpan.FromDays(7);
            options.SlidingExpiration = false;
            options.Events.OnValidatePrincipal = async context =>
            {
                var db = context.HttpContext.RequestServices.GetRequiredService<CommunityDbContext>();
                var stamp = context.Principal?.FindFirstValue("security_stamp");
                var id = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                var account = int.TryParse(id, out var userId)
                    ? await db.Profiles.AsNoTracking().SingleOrDefaultAsync(profile => profile.Id == userId, context.HttpContext.RequestAborted) : null;
                if (account is null || account.IsSuspended || stamp != account.SecurityStamp
                    || context.Principal?.IsInRole("Administrator") != account.IsAdministrator)
                {
                    context.RejectPrincipal();
                    await context.HttpContext.SignOutAsync();
                }
            };
            options.Events.OnRedirectToLogin = context => { context.Response.StatusCode = 401; return Task.CompletedTask; };
            options.Events.OnRedirectToAccessDenied = context => { context.Response.StatusCode = 403; return Task.CompletedTask; };
        });
        services.AddAuthorization();
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = 429;
            options.OnRejected = async (context, cancellationToken) =>
            {
                context.HttpContext.Response.Headers.RetryAfter = "60";
                await context.HttpContext.Response.WriteAsJsonAsync(new { message = "Too many requests. Wait before trying again." }, cancellationToken);
            };
            options.GlobalLimiter = PartitionedRateLimiter.CreateChained(
                PartitionedRateLimiter.Create<HttpContext, string>(context => RateLimitPartition.GetFixedWindowLimiter(
                    context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                    _ => new FixedWindowRateLimiterOptions { PermitLimit = 1200, Window = TimeSpan.FromMinutes(1) })),
                PartitionedRateLimiter.Create<HttpContext, string>(context => RateLimitPartition.GetFixedWindowLimiter(
                    $"{context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? context.Connection.RemoteIpAddress?.ToString() ?? "unknown"}:{(HttpMethods.IsGet(context.Request.Method) ? "read" : "write")}",
                    _ => new FixedWindowRateLimiterOptions { PermitLimit = HttpMethods.IsGet(context.Request.Method) ? 600 : 90, Window = TimeSpan.FromMinutes(1) })));
            options.AddPolicy("auth", context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "local",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 20, Window = TimeSpan.FromMinutes(1) }));
            options.AddPolicy("chat", context => RateLimitPartition.GetFixedWindowLimiter(
                context.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 60, Window = TimeSpan.FromMinutes(1) }));
        });
        return services;
    }
}
