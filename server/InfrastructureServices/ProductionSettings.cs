using System.Net;
using System.Net.Mail;
using Microsoft.Data.Sqlite;

namespace BaseWebApp.Server.InfrastructureServices;

public sealed class ProductionSettings
{
    public string PublicOrigin { get; set; } = "";
    public string DataProtectionKeysPath { get; set; } = "";
    public string KeyCertificatePath { get; set; } = "";
    public string KeyCertificatePassword { get; set; } = "";
    public string[] TrustedProxies { get; set; } = [];

    public static ProductionSettings Load(IConfiguration configuration, IHostEnvironment environment)
    {
        var settings = configuration.GetSection("Production").Get<ProductionSettings>() ?? new();
        if (!environment.IsProduction()) return settings;
        if (!Uri.TryCreate(settings.PublicOrigin, UriKind.Absolute, out var origin) || origin.Scheme != "https"
            || origin.AbsolutePath != "/" || !string.IsNullOrEmpty(origin.Query) || !string.IsNullOrEmpty(origin.Fragment) || !string.IsNullOrEmpty(origin.UserInfo))
            throw new InvalidOperationException("Production:PublicOrigin must be an HTTPS origin without a path or credentials.");
        if (!Path.IsPathFullyQualified(settings.DataProtectionKeysPath))
            throw new InvalidOperationException("Production:DataProtectionKeysPath must be an absolute persistent directory.");
        if (settings.TrustedProxies.Length == 0 || settings.TrustedProxies.Any(proxy => !IPAddress.TryParse(proxy, out _)))
            throw new InvalidOperationException("Production:TrustedProxies must explicitly list trusted reverse-proxy IP addresses.");
        var hosts = (configuration["AllowedHosts"] ?? "").Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (hosts.Length == 0 || hosts.Any(host => host.Contains('*')) || !hosts.Contains(origin.Host, StringComparer.OrdinalIgnoreCase))
            throw new InvalidOperationException("Production AllowedHosts must explicitly include the public hostname and must not contain wildcards.");
        var database = new SqliteConnectionStringBuilder(configuration.GetConnectionString("Community") ?? "").DataSource;
        if (!Path.IsPathFullyQualified(database))
            throw new InvalidOperationException("The production Community database must use an absolute path on persistent local storage.");
        if (!configuration.GetValue("Accounts:RequireConfirmedEmail", true))
            throw new InvalidOperationException("Production requires confirmed account email addresses.");
        if (!configuration.GetValue("Email:UseTls", true) || string.IsNullOrWhiteSpace(configuration["Email:Host"])
            || !MailAddress.TryCreate(configuration["Email:From"], out _)
            || configuration.GetValue("Email:Port", 587) is < 1 or > 65535)
            throw new InvalidOperationException("Production requires a TLS-enabled SMTP host and sender configured through Email settings.");
        if (!Path.IsPathFullyQualified(configuration["Accounts:PasswordDenylistPath"] ?? "")
            || !File.Exists(configuration["Accounts:PasswordDenylistPath"]))
            throw new InvalidOperationException("Production requires an absolute Accounts:PasswordDenylistPath containing compromised-password SHA256 hashes.");
        return settings;
    }
}
