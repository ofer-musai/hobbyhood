using System.ComponentModel.DataAnnotations;

namespace BaseWebApp.Server.Contracts;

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
