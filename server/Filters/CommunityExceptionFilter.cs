using BaseWebApp.Server.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace BaseWebApp.Server.Filters;

public class CommunityExceptionFilter : IExceptionFilter
{
    public void OnException(ExceptionContext context)
    {
        if (context.Exception is not CommunityException error) return;
        var status = error.Error switch
        {
            CommunityError.Invalid => 400,
            CommunityError.Unauthorized => 401,
            CommunityError.Forbidden => 403,
            CommunityError.NotFound => 404,
            CommunityError.Conflict => 409,
            _ => 500
        };
        context.Result = error.Detail is null ? new StatusCodeResult(status) : new ObjectResult(new { message = error.Detail }) { StatusCode = status };
        context.ExceptionHandled = true;
    }
}