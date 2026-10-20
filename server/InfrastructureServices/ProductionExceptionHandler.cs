using Microsoft.AspNetCore.Diagnostics;

namespace BaseWebApp.Server.InfrastructureServices;

public sealed class ProductionExceptionHandler(IProblemDetailsService problems, ILogger<ProductionExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext context, Exception exception, CancellationToken cancellationToken)
    {
        var status = exception is BadHttpRequestException requestError ? requestError.StatusCode : StatusCodes.Status500InternalServerError;
        if (status >= 500) logger.LogError(exception, "Unhandled request failure.");
        else logger.LogWarning("HTTP request rejected with status {StatusCode}.", status);
        context.Response.StatusCode = status;
        return await problems.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context,
            ProblemDetails = new()
            {
                Status = status,
                Title = status == 413 ? "Request body exceeds the 64 KiB limit." : "The request could not be completed.",
                Detail = status >= 500 ? "Try again later and include the trace ID when contacting support." : "Check the request format and size."
            }
        });
    }
}
