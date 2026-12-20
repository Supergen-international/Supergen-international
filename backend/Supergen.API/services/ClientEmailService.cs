using System.Net;
using System.Net.Mail;

namespace Supergen.API.Services;

public sealed class ClientEmailService
{
    private readonly IConfiguration _configuration;
    private readonly ILogger<ClientEmailService> _logger;

    public ClientEmailService(IConfiguration configuration, ILogger<ClientEmailService> logger)
    {
        _configuration = configuration;
        _logger = logger;
    }

    public async Task SendApplicationStatusAsync(string? email, string candidateName, string scholarshipTitle, string status, string? reason, CancellationToken cancellationToken)
    {
        var recipient = email?.Trim();
        if (string.IsNullOrWhiteSpace(recipient)) return;

        // Configuration values can come from appsettings, user secrets, or
        // environment variables (Email__SmtpHost, Email__Username, etc.).
        var host = _configuration["Email:SmtpHost"]?.Trim();
        var username = _configuration["Email:Username"]?.Trim();
        var password = _configuration["Email:Password"];
        if (!string.IsNullOrWhiteSpace(username) &&
            username.Contains('@') == false &&
            string.Equals(host, "smtp.gmail.com", StringComparison.OrdinalIgnoreCase))
        {
            username = $"{username}@gmail.com";
        }
        var from = (_configuration["Email:From"] ?? username)?.Trim();
        if (string.IsNullOrWhiteSpace(host) || string.IsNullOrWhiteSpace(username) ||
            string.IsNullOrWhiteSpace(password) || string.IsNullOrWhiteSpace(from))
        {
            _logger.LogWarning("Client email was not sent because SMTP credentials are not configured.");
            return;
        }

        try
        {
            using var client = new SmtpClient(host, _configuration.GetValue<int?>("Email:SmtpPort") ?? 587)
            {
                EnableSsl = _configuration.GetValue("Email:EnableSsl", true),
                UseDefaultCredentials = false,
                DeliveryMethod = SmtpDeliveryMethod.Network,
                Credentials = new NetworkCredential(username, password)
            };
            using var message = new MailMessage(from, recipient)
            {
                IsBodyHtml = false,
                Subject = $"Your SUPERGEN application status: {status}",
                Body = $"Hello {candidateName},\n\nYour application for {scholarshipTitle} has been {status.ToLowerInvariant()}.\n\nReview reason: {reason ?? "No additional reason was provided."}\n\nYou can view your latest status in the SUPERGEN client portal.\n\nSUPERGEN 2020 INTERNATIONAL"
            };
            message.ReplyToList.Add(new MailAddress(recipient));
            await client.SendMailAsync(message, cancellationToken);
        }
        catch (Exception exception)
        {
            _logger.LogError(exception, "Unable to send application status email to {Email}.", email);
        }
    }

    public Task SendOrderStatusAsync(string? email, string orderTitle, string status, CancellationToken cancellationToken) =>
        SendApplicationStatusAsync(email, "there", orderTitle, status, null, cancellationToken);
}
