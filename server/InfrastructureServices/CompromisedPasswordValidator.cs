using System.Security.Cryptography;
using System.Text;
using BaseWebApp.Server.Models;
using Microsoft.AspNetCore.Identity;

namespace BaseWebApp.Server.InfrastructureServices;

public sealed class CompromisedPasswordValidator(IConfiguration configuration) : IPasswordValidator<CommunityProfile>
{
    private readonly HashSet<string> hashes = Load(configuration["Accounts:PasswordDenylistPath"]);

    private static HashSet<string> Load(string? path)
    {
        if (string.IsNullOrWhiteSpace(path)) return new(StringComparer.OrdinalIgnoreCase);
        var lines = File.ReadLines(path).Where(line => !string.IsNullOrWhiteSpace(line)).Select(line => line.Trim()).ToArray();
        if (lines.Length == 0 || lines.Any(line => line.Length != 64 || line.Any(character => !Uri.IsHexDigit(character))))
            throw new InvalidOperationException("Password denylist must contain one SHA256 hex digest per line and must not be empty.");
        return new(lines, StringComparer.OrdinalIgnoreCase);
    }

    public Task<IdentityResult> ValidateAsync(UserManager<CommunityProfile> manager, CommunityProfile user, string? password)
    {
        var digest = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(password ?? "")));
        return Task.FromResult(hashes.Contains(digest)
            ? IdentityResult.Failed(new IdentityError { Code = "CompromisedPassword", Description = "Choose a password that has not appeared in a known breach." })
            : IdentityResult.Success);
    }
}
