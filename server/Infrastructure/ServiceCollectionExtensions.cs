using System.Security.Claims;
using System.Text.Json.Serialization;
using System.Threading.RateLimiting;
using BaseWebApp.Server.Data;
using BaseWebApp.Server.Filters;
using BaseWebApp.Server.Models;
using BaseWebApp.Server.Repositories;
using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BaseWebApp.Server.Infrastructure;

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
        services.AddScoped<ProfileService>();
        services.AddScoped<GroupAccess>();
        services.AddScoped<GroupService>();
        services.AddScoped<GroupMeetupService>();
        services.AddScoped<GroupChatService>();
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
            options.ExpireTimeSpan = TimeSpan.FromDays(7);
            options.Events.OnRedirectToLogin = context => { context.Response.StatusCode = 401; return Task.CompletedTask; };
            options.Events.OnRedirectToAccessDenied = context => { context.Response.StatusCode = 403; return Task.CompletedTask; };
        });
        services.AddAuthorization();
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = 429;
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
