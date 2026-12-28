using System.Security.Cryptography;
using System.Text;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>Persist these messages in the same partition and transaction as the request.</summary>
public static class WalkthroughEmails
{
    public const string ReceiptSubject = "Thanks for reaching out to BridgeWay Refer";

    public static string ReceiptBody(string name, string businessName) =>
        "Hi " + name + ",\n\nThanks for reaching out to BridgeWay Refer! We received your walkthrough request for " + businessName +
        ", and we'll be in contact soon to find a time that works for you.\n\nTalk soon,\nThe BridgeWay Refer Team";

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
        receipt["body"] = ReceiptBody(name, businessName);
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
