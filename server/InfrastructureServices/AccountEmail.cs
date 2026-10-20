using System.Net;
using System.Net.Mail;
using System.Text.Json;

namespace BaseWebApp.Server.InfrastructureServices;

public sealed class AccountEmail(IConfiguration configuration, IWebHostEnvironment environment, ILogger<AccountEmail> logger)
{
    public async Task SendAsync(string recipient, string purpose, string token, CancellationToken cancellationToken)
    {
        var origin = configuration["Production:PublicOrigin"];
        if (string.IsNullOrWhiteSpace(origin) && environment.IsDevelopment()) origin = "http://localhost:5173";
        if (!Uri.TryCreate(origin, UriKind.Absolute, out var uri))
            throw new InvalidOperationException("An absolute Production:PublicOrigin is required to create account email links.");
        var link = $"{uri.GetLeftPart(UriPartial.Authority)}/?accountAction={purpose}&email={Uri.EscapeDataString(recipient)}&token={Uri.EscapeDataString(token)}";
        var host = configuration["Email:Host"];
        if (environment.IsDevelopment() && string.IsNullOrWhiteSpace(host))
        {
            var outbox = configuration["Email:DevelopmentOutboxPath"];
            if (string.IsNullOrWhiteSpace(outbox))
                throw new InvalidOperationException("Configure SMTP or Email:DevelopmentOutboxPath for account email delivery.");
            Directory.CreateDirectory(outbox);
            var file = Path.Combine(outbox, $"{Guid.NewGuid():N}.json");
            await File.WriteAllTextAsync(file, JsonSerializer.Serialize(new { recipient, purpose, link }), cancellationToken);
            logger.LogInformation("Account email written to the private development outbox.");
            return;
        }
        if (string.IsNullOrWhiteSpace(host)) throw new InvalidOperationException("Email delivery is not configured.");
        using var client = new SmtpClient(host, configuration.GetValue("Email:Port", 587))
        {
            EnableSsl = configuration.GetValue("Email:UseTls", true),
            Credentials = new NetworkCredential(configuration["Email:Username"], configuration["Email:Password"]),
            Timeout = 15000
        };
        using var message = new MailMessage(configuration["Email:From"] ?? "", recipient)
        {
            Subject = purpose == "verify" ? "Verify your hobbyhood email" : "Reset your hobbyhood password",
            Body = $"Open this link to {purpose} your account. It expires in one hour.\n\n{link}\n\nIf you did not request this, ignore this message."
        };
        await client.SendMailAsync(message, cancellationToken);
        logger.LogInformation("Account email delivered for {Purpose}.", purpose);
    }
}
