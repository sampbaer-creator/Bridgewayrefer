using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>The email a new customer gets when setup finishes. Save it in the same transaction that opens the workspace.</summary>
public static class WelcomeEmail
{
    public const string Kind = "welcome";
    /// <summary>One fixed ID per workspace. Save it with an upsert, so a leftover copy can never block activation.</summary>
    public const string Id = "alert-welcome";
    public const string Subject = "Welcome to BridgeWay Refer";

    public static string Body(string? ownerName, string businessName, string origin) =>
        (string.IsNullOrWhiteSpace(ownerName) ? "Hello," : "Hi " + ownerName.Trim() + ",") + "\n\n" +
        businessName + " is set up on BridgeWay. Sign in to your dashboard here:\n" + origin + "/sign-in\n\n" +
        "Next steps:\n" +
        "1. Check the alert email in your business settings. New referral notices go there.\n" +
        "2. Add the partners who will hand out your cards.\n" +
        "3. Send yourself a test referral when your cards arrive.\n\n" +
        "Questions? Just reply to this email.\n\nThe BridgeWay Refer Team";

    public static string Recipient(JObject business) =>
        new[] { business.Value<string>("ownerEmail"), business.Value<string>("ownerSignInEmail"), business.Value<string>("alertEmail") }
            .Select(email => email?.Trim() ?? "").FirstOrDefault(WalkthroughEmails.ValidContactEmail) ?? "";

    /// <summary>Returns null when the workspace has no usable email address, so setup never fails because of the email.</summary>
    public static JObject? Create(CosmosStore store, Settings settings, JObject business)
    {
        var recipient = Recipient(business);
        if (recipient.Length == 0) return null;
        var doc = AlertWorker.NewAlert(store, Id);
        doc["kind"] = Kind; doc["recipient"] = recipient; doc["subject"] = Subject;
        doc["body"] = Body(business.Value<string>("ownerName"), business.Value<string>("name") ?? "Your workspace", settings.PublicOrigin);
        return doc;
    }
}
