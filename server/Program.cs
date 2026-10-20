using BaseWebApp.Server.Data;
using BaseWebApp.Server.InfrastructureServices;
using System.Net;
using System.Diagnostics;
using System.Security.Cryptography.X509Certificates;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Diagnostics.HealthChecks;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Diagnostics.HealthChecks;
using OpenTelemetry.Metrics;
using OpenTelemetry.Resources;
using OpenTelemetry.Trace;

var builder = WebApplication.CreateBuilder(args);

var databaseCommand = args.Contains("--database") || args.Contains("--admin-email");
var production = databaseCommand ? new ProductionSettings() : ProductionSettings.Load(builder.Configuration, builder.Environment);
builder.Logging.AddJsonConsole(options => options.IncludeScopes = true);
builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 64 * 1024;
    options.Limits.RequestHeadersTimeout = TimeSpan.FromSeconds(15);
    options.AddServerHeader = false;
});
builder.Services.AddProblemDetails(options => options.CustomizeProblemDetails = context =>
    context.ProblemDetails.Extensions["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier);
builder.Services.AddExceptionHandler<ProductionExceptionHandler>();
var keys = builder.Services.AddDataProtection().SetApplicationName("hobbyhood");
if (!string.IsNullOrWhiteSpace(production.DataProtectionKeysPath))
    keys.PersistKeysToFileSystem(new DirectoryInfo(production.DataProtectionKeysPath));
if (!string.IsNullOrWhiteSpace(production.KeyCertificatePath))
    keys.ProtectKeysWithCertificate(X509CertificateLoader.LoadPkcs12FromFile(production.KeyCertificatePath, production.KeyCertificatePassword));
else if (OperatingSystem.IsWindows() && builder.Environment.IsProduction() && !databaseCommand)
    keys.ProtectKeysWithDpapi();
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = production.TrustedProxies.Length == 0 ? ForwardedHeaders.None : ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.ForwardLimit = 1;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
    foreach (var proxy in production.TrustedProxies) options.KnownProxies.Add(IPAddress.Parse(proxy));
});
builder.Services.AddHttpsRedirection(options => options.HttpsPort = 443);
builder.Services.AddHsts(options => { options.MaxAge = TimeSpan.FromDays(180); });
builder.Services.AddCommunityServices(builder.Configuration);
builder.Services.AddCommunityAuthentication();
if (builder.Environment.IsProduction())
    builder.Services.Configure<CookieAuthenticationOptions>(CookieAuthenticationDefaults.AuthenticationScheme, options => options.Cookie.SecurePolicy = CookieSecurePolicy.Always);
builder.Services.AddHealthChecks().AddCheck<DatabaseReadinessCheck>("database", tags: ["ready"]);
builder.Services.AddOpenTelemetry().ConfigureResource(resource => resource.AddService("hobbyhood-api"))
    .WithMetrics(metrics =>
    {
        metrics.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation().AddRuntimeInstrumentation();
        if (!string.IsNullOrWhiteSpace(builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"])) metrics.AddOtlpExporter();
    })
    .WithTracing(tracing =>
    {
        tracing.AddAspNetCoreInstrumentation(options =>
        {
            options.Filter = context => !context.Request.Path.StartsWithSegments("/health");
            options.EnrichWithHttpRequest = (activity, request) => activity.SetTag("url.query", null);
        }).AddHttpClientInstrumentation();
        if (!string.IsNullOrWhiteSpace(builder.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"])) tracing.AddOtlpExporter();
    });
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

if (await DatabaseOperations.TryRunAsync(args, app.Services)) return;
if (args.Contains("--admin-email"))
{
    var position = Array.IndexOf(args, "--admin-email");
    if (position + 1 >= args.Length) throw new InvalidOperationException("--admin-email requires an existing verified account email.");
    using var scope = app.Services.CreateScope();
    await GroupSchema.ValidateCurrentAsync(scope.ServiceProvider.GetRequiredService<CommunityDbContext>());
    var users = scope.ServiceProvider.GetRequiredService<Microsoft.AspNetCore.Identity.UserManager<BaseWebApp.Server.Models.CommunityProfile>>();
    var account = await users.FindByEmailAsync(args[position + 1]) ?? throw new InvalidOperationException("Administrator account does not exist.");
    if (!account.EmailConfirmed || account.IsSuspended) throw new InvalidOperationException("Administrator account must be verified and active.");
    account.IsAdministrator = true;
    var result = await users.UpdateSecurityStampAsync(account);
    if (!result.Succeeded) throw new InvalidOperationException(string.Join(" ", result.Errors.Select(error => error.Description)));
    app.Logger.LogInformation("Administrator access enabled for profile {ProfileId}; sessions revoked.", account.Id);
    return;
}
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<CommunityDbContext>();
    if (app.Environment.IsProduction()) await GroupSchema.ValidateCurrentAsync(db);
    else await GroupSchema.InitializeAsync(db);
    if (app.Environment.IsDevelopment()) await GroupSeed.SeedAsync(db);
    if (app.Environment.IsProduction())
    {
        _ = scope.ServiceProvider.GetRequiredService<Microsoft.AspNetCore.Identity.IPasswordValidator<BaseWebApp.Server.Models.CommunityProfile>>();
        var protector = scope.ServiceProvider.GetRequiredService<IDataProtectionProvider>().CreateProtector("hobbyhood.startup-check");
        var probe = Guid.NewGuid().ToString("N");
        if (protector.Unprotect(protector.Protect(probe)) != probe)
            throw new InvalidOperationException("Persistent authentication key protection failed its startup check.");
    }
}

app.UseForwardedHeaders();
app.UseMiddleware<RequestTelemetryMiddleware>();
app.UseExceptionHandler();
app.UseStatusCodePages(async context =>
{
    var response = context.HttpContext.Response;
    await Results.Problem(statusCode: response.StatusCode, extensions: new Dictionary<string, object?>
    {
        ["traceId"] = Activity.Current?.Id ?? context.HttpContext.TraceIdentifier
    }).ExecuteAsync(context.HttpContext);
});
if (app.Environment.IsProduction())
{
    app.UseHsts();
    app.UseHttpsRedirection();
}
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseMiddleware<CommunityRequestHeaderMiddleware>();
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapControllers();
app.MapHealthChecks("/health/live", new HealthCheckOptions { Predicate = _ => false }).AllowAnonymous();
app.MapHealthChecks("/health/ready", new HealthCheckOptions
{
    Predicate = registration => registration.Tags.Contains("ready"),
    ResultStatusCodes = { [HealthStatus.Unhealthy] = StatusCodes.Status503ServiceUnavailable }
}).AllowAnonymous();

app.Run();
