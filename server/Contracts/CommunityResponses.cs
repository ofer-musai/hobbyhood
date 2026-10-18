namespace BaseWebApp.Server.Contracts;

public record PublicProfileResponse(int Id, string Name, string Bio, string Location, string Avatar, List<string> Hobbies, double Latitude, double Longitude);
public record OwnProfileResponse(int Id, string Name, string Email, string Bio, string Location, string Avatar, List<string> Hobbies, double Latitude, double Longitude);
public record StatusResponse(string Status);
public record IdResponse(int Id);