using System.Net;
using System.Security.Cryptography;
using System.Text;
using MimeKit;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>Persist these messages in the same partition and transaction as the request.</summary>
public static class WalkthroughEmails
{
    public const string ReceiptSubject = "Your BridgeWay demo is ready";

    /// <summary>The video on How it works. The page anchor and still image belong to lib/walkthrough-video.ts in the web app.</summary>
    static string VideoUrl(string origin) => origin + "/how-it-works#watch";
    static string DemoUrl(string origin) => origin + "/demo";

    /// <summary>"Dana Reed" becomes "Dana". A title such as "Dr. Reed" is kept whole.</summary>
    static string Greeting(string name)
    {
        var first = name.Trim().Split(' ')[0];
        return first.EndsWith('.') ? name.Trim() : first;
    }

    /// <summary>Used while online setup is unavailable: opens a ready-written email asking for a setup link.</summary>
    static string AskForSetupUrl(string businessName) =>
        "mailto:support@bridgewayrefer.com?subject=" + Uri.EscapeDataString("Set up BridgeWay for " + businessName) +
        "&body=" + Uri.EscapeDataString("Please send me the setup link for " + businessName + ".");

    /// <summary>The plain text version. Keep its words in step with ReceiptHtml.</summary>
    public static string ReceiptBody(string name, string businessName, string origin, string? setupUrl = null) =>
        "Hi " + Greeting(name) + ",\n\n" +
        "Thanks for asking to see BridgeWay. Here's how it works in 90 seconds:\n" + VideoUrl(origin) + "\n\n" +
        "Now try it yourself. It's the real dashboard filled with made-up referrals, so click anything you like:\n" + DemoUrl(origin) + "\n\n" +
        "Ready to set up " + businessName + "?\n" +
        "$50 a month includes your partner cards, your dashboard and your whole team. No contract. Cancel anytime.\n" +
        (setupUrl is null ? "Reply to this email to get your setup link." : "Start setup:\n" + setupUrl) + "\n\n" +
        "BridgeWay Refer\n" + origin;

    // Mail apps do not play video, so the link is a picture with a play button. The logo and that picture are the only
    // remote images: no tracking pixels, scripts or user-provided markup. Tables and inline styles are for Outlook.
    public static string ReceiptHtml(string name, string businessName, string origin, string? setupUrl = null)
    {
        var business = WebUtility.HtmlEncode(businessName);
        var setup = WebUtility.HtmlEncode(setupUrl ?? AskForSetupUrl(businessName));
        var setupLabel = setupUrl is null ? "Get my setup link" : "Start setup";
        return $$"""
            <!doctype html>
            <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>{{ReceiptSubject}}</title></head>
            <body style="margin:0;padding:0;background:#f4f2ee;font-family:'Segoe UI',Helvetica,Arial,sans-serif;color:#2b3542;">
            <div style="display:none;max-height:0;overflow:hidden;">A 90-second video, and a demo you can click through yourself.</div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f4f2ee"><tr><td align="center" style="padding:24px 12px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#ffffff" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
            <tr><td align="center" style="padding:28px 28px 0;"><img src="{{origin}}/brand-logo.png" width="154" alt="BridgeWay Refer" style="display:block;width:154px;height:auto;border:0;"></td></tr>
            <tr><td align="center" style="padding:28px 28px 24px;">
            <h1 style="margin:0 0 12px;font-size:27px;line-height:1.25;font-weight:700;color:#1f2631;">Know who sends you every referral</h1>
            <p style="margin:0;font-size:16px;line-height:1.6;">Hi {{WebUtility.HtmlEncode(Greeting(name))}}, thanks for asking to see BridgeWay. Here's how it works in 90 seconds.</p>
            </td></tr>
            <tr><td><a href="{{VideoUrl(origin)}}" style="display:block;"><img src="{{origin}}/photos/walkthrough-email-2026-12.jpg" width="560" alt="Watch the 90-second video" style="display:block;width:100%;height:auto;border:0;"></a></td></tr>
            <tr><td align="center" style="padding:32px 28px;">
            <h2 style="margin:0 0 8px;font-size:21px;line-height:1.3;color:#1f2631;">Now try it yourself</h2>
            <p style="margin:0 0 20px;font-size:16px;line-height:1.6;">It's the real dashboard filled with made-up referrals, so click anything you like.</p>
            <table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" style="border:2px solid #2b3542;border-radius:10px;"><a href="{{DemoUrl(origin)}}" style="display:block;padding:12px 28px;font-size:16px;font-weight:700;color:#2b3542;text-decoration:none;">Open the demo</a></td></tr></table>
            </td></tr>
            <tr><td align="center" bgcolor="#1f2631" style="padding:36px 28px;background:#1f2631;color:#ffffff;">
            <h2 style="margin:0 0 8px;font-size:24px;line-height:1.3;color:#ffffff;">Ready to set up {{business}}?</h2>
            <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#ffffff;">$50 a month includes your partner cards, your dashboard and your whole team. No contract. Cancel anytime.</p>
            <table role="presentation" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#8cc4ee" style="background:#8cc4ee;border-radius:10px;"><a href="{{setup}}" style="display:block;padding:16px 36px;font-size:17px;font-weight:700;color:#1f2631;text-decoration:none;">{{setupLabel}}</a></td></tr></table>
            </td></tr>
            </table>
            <p style="margin:20px 0 0;font-size:13px;line-height:1.6;color:#2b3542;">BridgeWay Refer &middot; <a href="{{origin}}" style="color:#2b3542;">bridgewayrefer.com</a></p>
            </td></tr></table>
            </body></html>
            """;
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

    public static IEnumerable<JObject> Create(CosmosStore store, Settings settings, string id, string name, string email, string businessName, string? phone, string? notes, string? setupUrl)
    {
        var receipt = AlertWorker.NewAlert(store, id + "-receipt");
        receipt["recipient"] = email.ToLowerInvariant();
        if (settings.CloudflareEmailSendingConfigured)
        {
            receipt["from"] = settings.WalkthroughFromAddress;
            receipt["replyTo"] = settings.SupportFromAddress;
        }
        receipt["subject"] = ReceiptSubject;
        receipt["body"] = ReceiptBody(name, businessName, settings.PublicOrigin, setupUrl);
        receipt["htmlBody"] = ReceiptHtml(name, businessName, settings.PublicOrigin, setupUrl);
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
