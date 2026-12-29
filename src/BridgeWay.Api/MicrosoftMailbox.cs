using System.Net;
using System.Net.Http.Headers;
using System.Text;
using MimeKit;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>
/// Sends all BridgeWay email from the Exchange Online mailbox through Microsoft Graph. The app signs in as itself, and
/// Exchange limits it to this one mailbox (docs/exchange-email.md), so no mailbox password or user token is stored.
/// </summary>
public sealed class MicrosoftMailbox(IHttpClientFactory clients, Settings settings)
{
    readonly SemaphoreSlim gate = new(1, 1);
    string? cachedAccess;
    DateTimeOffset accessExpires;

    async Task<string> AccessToken(CancellationToken ct)
    {
        await gate.WaitAsync(ct);
        try
        {
            if (cachedAccess is not null && accessExpires > DateTimeOffset.UtcNow.AddMinutes(2)) return cachedAccess;
            using var response = await clients.CreateClient().PostAsync(
                "https://login.microsoftonline.com/" + Uri.EscapeDataString(settings.MailTenantId) + "/oauth2/v2.0/token",
                new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["client_id"] = settings.ClientId, ["client_secret"] = settings.ClientSecret,
                    ["grant_type"] = "client_credentials", ["scope"] = "https://graph.microsoft.com/.default",
                }), ct);
            if (!response.IsSuccessStatusCode) throw new IOException("Microsoft did not authorize the email sender (HTTP " + (int)response.StatusCode + ").");
            var tokens = JObject.Parse(await response.Content.ReadAsStringAsync(ct));
            cachedAccess = tokens.Value<string>("access_token") ?? throw new IOException("Microsoft did not return an email token.");
            accessExpires = DateTimeOffset.UtcNow.AddSeconds(Math.Clamp(tokens.Value<int>("expires_in"), 0, 86400));
            return cachedAccess;
        }
        finally { gate.Release(); }
    }

    /// <summary>Keeps an approved alias chosen by the caller. Anything else is sent from the main address.</summary>
    static string Sender(MimeMessage message, Settings settings)
    {
        var chosen = message.From.Mailboxes.FirstOrDefault()?.Address;
        return new[] { settings.SetupFromAddress, settings.WalkthroughFromAddress }
            .FirstOrDefault(alias => alias.Length > 0 && string.Equals(alias, chosen, StringComparison.OrdinalIgnoreCase)) ?? settings.MailFromAddress;
    }

    /// <summary>Sets an approved sender and encodes the message for Graph.</summary>
    public static async Task<byte[]> Encode(MimeMessage message, Settings settings, CancellationToken ct)
    {
        var sender = Sender(message, settings);
        message.From.Clear(); message.From.Add(new MailboxAddress("BridgeWay Refer", sender));
        // Mail servers may reject lines over 998 characters, and raw accents need an encoding header.
        message.Prepare(EncodingConstraint.SevenBit);
        // Email needs CRLF line endings. MimeKit uses the server's own, and LF from Linux garbles long lines and links.
        var format = FormatOptions.Default.Clone(); format.NewLineFormat = NewLineFormat.Dos;
        using var stream = new MemoryStream();
        await message.WriteToAsync(format, stream, ct);
        return stream.ToArray();
    }

    public async Task Send(MimeMessage message, CancellationToken ct)
    {
        if (!settings.EmailDeliveryConfigured) throw new IOException("The Exchange sender is not configured.");
        var mime = await Encode(message, settings, ct);
        using var request = new HttpRequestMessage(HttpMethod.Post,
            "https://graph.microsoft.com/v1.0/users/" + Uri.EscapeDataString(settings.MailboxUser) + "/sendMail");
        request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", await AccessToken(ct));
        request.Content = new StringContent(Convert.ToBase64String(mime), Encoding.ASCII, "text/plain");
        using var response = await clients.CreateClient().SendAsync(request, ct);
        if (response.IsSuccessStatusCode) return;
        if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden) cachedAccess = null;
        throw new IOException("Microsoft did not accept the email (HTTP " + (int)response.StatusCode + ").");
    }

    /// <summary>The sender's own mailbox and the team inboxes. One is outside Microsoft 365, so a block on outside email shows up.</summary>
    public static string[] TestRecipients(Settings settings) =>
        [.. new[] { settings.MailFromAddress }.Concat(WalkthroughEmails.NotificationRecipients(settings)).Distinct(StringComparer.OrdinalIgnoreCase)];

    public static void MapEndpoints(WebApplication app, Settings settings)
    {
        var admin = app.MapGroup("/api/admin/email");
        admin.AddEndpointFilter(async (ctx, next) =>
        {
            if (ctx.HttpContext.User.Identity?.IsAuthenticated != true) throw new ApiError(401, "Please sign in.");
            if (!settings.IsPlatformAdmin(ctx.HttpContext.User)) throw new ApiError(403, "Platform administrator access is required.");
            return await next(ctx);
        });
        admin.MapGet("", () => Results.Ok(new { configured = settings.EmailDeliveryConfigured, email = settings.MailFromAddress, setupEmail = settings.SetupFromAddress, walkthroughEmail = settings.WalkthroughFromAddress }));
        admin.MapPost("/test", async (MicrosoftMailbox mail, CancellationToken ct) =>
        {
            var recipients = TestRecipients(settings);
            var message = new MimeMessage(); message.To.AddRange(recipients.Select(MailboxAddress.Parse));
            message.Subject = "BridgeWay email test";
            message.Body = new TextPart("plain") { Text = "BridgeWay can send email from this mailbox. Walkthrough replies, setup links, welcome emails and referral alerts all use it." };
            try { await mail.Send(message, ct); }
            catch (IOException e) { throw new ApiError(502, e.Message); }
            return Results.Ok(new { accepted = true, recipients });
        });
    }
}
