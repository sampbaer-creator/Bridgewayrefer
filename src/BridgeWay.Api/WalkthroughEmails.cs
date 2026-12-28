using System.Net;
using System.Security.Cryptography;
using System.Text;
using MimeKit;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>Persist these messages in the same partition and transaction as the request.</summary>
public static class WalkthroughEmails
{
    public const string ReceiptSubject = "Thanks for reaching out to BridgeWay Refer";

    /// <summary>The video on How it works. The page anchor and still image belong to lib/walkthrough-video.ts in the web app.</summary>
    static string VideoUrl(string origin) => origin + "/how-it-works#watch";

    public static string ReceiptBody(string name, string businessName, string origin) =>
        "Hi " + name + ",\n\nThanks for reaching out to BridgeWay Refer! We received your walkthrough request for " + businessName +
        ", and we'll be in contact soon to find a time that works for you.\n\n" +
        "While you wait, here is a 90-second look at how it works:\n" + VideoUrl(origin) + "\n\nTalk soon,\nThe BridgeWay Refer Team";

    // Mail apps do not play video, so the link becomes a picture with a play button. That still is the only remote image:
    // no tracking pixels, scripts or user-provided markup. The words come from ReceiptBody, so both versions match.
    public static string ReceiptHtml(string name, string businessName, string origin) =>
        "<!doctype html><html><body style=\"margin:0;background:#f4f2ee;font-family:Arial,sans-serif;color:#303236;\">" +
        "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr><td align=\"center\" style=\"padding:24px 12px;\">" +
        "<table role=\"presentation\" width=\"100%\" style=\"max-width:560px;background:#fdfdfe;border:1px solid #d9ccba;\" cellpadding=\"0\" cellspacing=\"0\">" +
        "<tr><td style=\"padding:24px;background:#2b3542;color:#fdfdfe;font-size:24px;font-weight:bold;\">BridgeWay Refer</td></tr>" +
        "<tr><td style=\"padding:28px;font-size:16px;line-height:1.6;\"><h1 style=\"font-size:23px;line-height:1.3;color:#2b3542;margin:0 0 20px;\">Request received</h1>" +
        string.Join("", ReceiptBody(name, businessName, origin).Split("\n\n").Select(p => Paragraph(p, origin))) +
        "</td></tr><tr><td style=\"padding:18px 28px;background:#eae5dc;font-size:13px;color:#303236;\">BridgeWay Refer &middot; bridgewayrefer.com</td></tr>" +
        "</table></td></tr></table></body></html>";

    static string Paragraph(string text, string origin)
    {
        var url = VideoUrl(origin);
        var video = text.EndsWith("\n" + url, StringComparison.Ordinal);
        if (video) text = text[..^(url.Length + 1)];
        return "<p style=\"margin:0 0 16px;\">" + WebUtility.HtmlEncode(text).Replace("\n", "<br>") + "</p>" + (video ?
            "<p style=\"margin:0 0 24px;\"><a href=\"" + url + "\" style=\"color:#303236;font-weight:bold;\">" +
            "<img src=\"" + origin + "/photos/walkthrough-email-2026-12.jpg\" width=\"504\" alt=\"\" style=\"display:block;width:100%;height:auto;margin:0 0 8px;border:0;\">" +
            "Watch the video</a></p>" : "");
    }

    public static MimeEntity MessageBody(JObject alert) => new BodyBuilder
    {
        TextBody = alert.Value<string>("body") ?? "",
        HtmlBody = alert.Value<string>("htmlBody")
    }.ToMessageBody();

    public static bool ValidContactEmail(string email) => Endpoints.ValidEmail(email) &&
        MailboxAddress.TryParse(email, out var mailbox) &&
        string.Equals(mailbox.Address, email, StringComparison.OrdinalIgnoreCase);

    public static string[] NotificationRecipients(Settings settings) => settings.WalkthroughNotifyEmails
        .Select(r => r.Trim()).Where(ValidContactEmail).Distinct(StringComparer.OrdinalIgnoreCase).ToArray();

    public static IEnumerable<JObject> Create(CosmosStore store, Settings settings, string id, string name, string email, string businessName, string? phone, string? notes)
    {
        var receipt = AlertWorker.NewAlert(store, id + "-receipt");
        receipt["recipient"] = email.ToLowerInvariant();
        if (settings.CloudflareEmailSendingConfigured)
        {
            receipt["from"] = settings.WalkthroughFromAddress;
            receipt["replyTo"] = settings.SupportFromAddress;
        }
        receipt["subject"] = ReceiptSubject;
        receipt["body"] = ReceiptBody(name, businessName, settings.PublicOrigin);
        receipt["htmlBody"] = ReceiptHtml(name, businessName, settings.PublicOrigin);
        receipt["ttl"] = 7776000;
        yield return receipt;
        foreach (var recipient in NotificationRecipients(settings))
        {
            var notice = AlertWorker.NewAlert(store, id + "-notice-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(recipient.ToLowerInvariant()))));
            notice["recipient"] = recipient; notice["replyTo"] = email;
            notice["subject"] = "New walkthrough request - " + businessName;
            notice["body"] = "Name: " + name + "\nBusiness: " + businessName + "\nEmail: " + email + "\nPhone: " + phone + "\nNotes: " + notes + "\n\nView requests: " + settings.PublicOrigin + "/admin";
            notice["ttl"] = 7776000;
            yield return notice;
        }
    }
}
