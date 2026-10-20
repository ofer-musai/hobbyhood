namespace BaseWebApp.Server.InfrastructureServices;

// Cross-site forms cannot set custom headers, so requiring one blocks CSRF on mutations.
public class CommunityRequestHeaderMiddleware(RequestDelegate next)
{
    public async Task InvokeAsync(HttpContext context)
    {
        if (context.Request.Path.StartsWithSegments("/api/community") &&
            context.Request.Method is not ("GET" or "HEAD" or "OPTIONS") &&
            context.Request.Headers["X-Community-Request"] != "1")
        {
            context.Response.StatusCode = StatusCodes.Status403Forbidden;
            return;
        }
        await next(context);
    }
}
