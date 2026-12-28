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

    /// <summary>
    /// Mail apps do not play video, so the reply also gets an HTML version where the link is a picture with a play button.
    /// It is built from the stored text, so the two versions always say the same thing. Office notices stay plain text.
    /// </summary>
    public static MimeEntity Mime(string alertId, string body, string origin)
    {
        var plain = new TextPart("plain") { Text = body };
        var url = VideoUrl(origin);
        if (!alertId.EndsWith("-receipt", StringComparison.Ordinal) || !body.Contains(url, StringComparison.Ordinal)) return plain;
        var html = new StringBuilder("<!doctype html>\n<html lang=\"en\"><body style=\"margin:0;padding:24px;background:#fdfdfe\">\n" +
            "<div style=\"max-width:560px;margin:0 auto;color:#303236;font:16px/1.5 Arial,Helvetica,sans-serif\">\n");
        foreach (var paragraph in body.Split("\n\n"))
        {
            var video = paragraph.EndsWith("\n" + url, StringComparison.Ordinal);
            var text = video ? paragraph[..^(url.Length + 1)] : paragraph;
            html.Append("<p style=\"margin:0 0 16px\">").Append(WebUtility.HtmlEncode(text).Replace("\n", "<br>\n")).Append("</p>\n");
            if (video)
                html.Append("<p style=\"margin:0 0 24px\"><a href=\"").Append(url).Append("\" style=\"color:#303236;font-weight:bold\">\n<img src=\"")
                    .Append(origin).Append("/photos/walkthrough-email-2026-12.jpg\" width=\"560\" alt=\"\"\n" +
                    " style=\"display:block;width:100%;max-width:560px;height:auto;margin:0 0 8px;border:0;border-radius:12px\">\nWatch the video</a></p>\n");
        }
        html.Append("</div>\n</body></html>\n");
        return new MultipartAlternative { plain, new TextPart("html") { Text = html.ToString() } };
    }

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
        receipt["ttl"] = 7776000;
        yield return receipt;
        foreach (var recipient in settings.WalkthroughNotifyEmails.Select(r => r.Trim()).Where(Endpoints.ValidEmail).Distinct(StringComparer.OrdinalIgnoreCase))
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
