using System.Diagnostics;

namespace BaseWebApp.Server.InfrastructureServices;

public sealed class RequestTelemetryMiddleware(RequestDelegate next, ILogger<RequestTelemetryMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        var started = Stopwatch.GetTimestamp();
        using var scope = logger.BeginScope(new Dictionary<string, object?> { ["TraceId"] = Activity.Current?.Id ?? context.TraceIdentifier });
        context.Response.OnStarting(() =>
        {
            context.Response.Headers["X-Trace-Id"] = Activity.Current?.Id ?? context.TraceIdentifier;
            context.Response.Headers.XContentTypeOptions = "nosniff";
            context.Response.Headers.CacheControl = "no-store";
            return Task.CompletedTask;
        });
        try { await next(context); }
        finally
        {
            if (!context.Request.Path.StartsWithSegments("/health"))
                logger.LogInformation("{Method} {Path} completed {StatusCode} in {ElapsedMilliseconds} ms.",
                    context.Request.Method, context.Request.Path, context.Response.StatusCode, Stopwatch.GetElapsedTime(started).TotalMilliseconds);
        }
    }
}
