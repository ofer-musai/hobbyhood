namespace BaseWebApp.Server.Services;

public enum CommunityError { Invalid, Unauthorized, Forbidden, NotFound, Conflict }

public class CommunityException(CommunityError error, string? message = null) : Exception(message)
{
    public CommunityError Error { get; } = error;
    public string? Detail { get; } = message;
}