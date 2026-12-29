using System.Net;
using System.Security.Cryptography;
using System.Text;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

public sealed record SelfSetupStart(string? Request, string? Token);

/// <summary>
/// Lets someone who requested a demo start setup from their email, at the normal Workspace price. The link holds a
/// secret made for that request. A workspace is created only when the link is opened, and at most once.
/// </summary>
public static class SelfSetup
{
    /// <summary>Test payments open real workspaces, so outside staging this needs a live Stripe key.</summary>
    public static bool Available(Settings settings) =>
        settings.StripeConfigured && settings.IdentityConfigured &&
        (StripeBillingService.IsLiveKey(settings.StripeSecretKey) || settings.RequireStripeTestMode && StripeBillingService.IsTestKey(settings.StripeSecretKey));

    public static string Link(string origin, Guid requestId, string token) => origin + "/onboard#request=" + requestId + "&token=" + token;

    /// <summary>The same link always leads to the same workspace, so opening it twice does not create two.</summary>
    public static string BusinessId(string token) =>
        "biz-" + Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes("self-setup:" + token))).ToLowerInvariant()[..24];

    public static bool Owns(JObject? request, string inviteId) =>
        request?.Value<string>("type") == "demo-request" && string.Equals(request.Value<string>("setupTokenId"), inviteId, StringComparison.Ordinal);

    public static void MapSelfSetup(this WebApplication app, Settings settings)
    {
        app.MapPost("/api/onboarding/start", async (SelfSetupStart data, CosmosStore store, StripeBillingService stripe, ILoggerFactory loggers, CancellationToken ct) =>
        {
            var inviteId = OnboardingRules.InviteId(data.Token);
            if (inviteId is null || !Guid.TryParse(data.Request, out var requestId)) throw new ApiError(400, "This setup link is invalid.");
            var businessId = BusinessId(data.Token!);
            if (await store.Business(businessId, ct) is not null) return Results.Ok(new { workspace = businessId });

            store.UseBusiness(CosmosStore.PlatformPartition);
            var request = await store.Read("demo-request-" + requestId, ct);
            if (!Owns(request, inviteId)) throw new ApiError(404, "This setup link has expired. Email us and we’ll send a new one.");
            var unavailable = new ApiError(503, "Online setup isn’t available right now. Email us and we’ll get you started.");
            if (!Available(settings)) throw unavailable;
            try { await stripe.ValidatePrice(BillingPlans.Workspace, ct); }
            catch (Exception e) when (e is not OperationCanceledException)
            {
                loggers.CreateLogger("SelfSetup").LogError("Self setup is blocked: the Workspace price could not be validated ({Error}).", e.GetType().Name);
                throw unavailable;
            }

            store.UseBusiness(businessId);
            var (business, invite) = OnboardingRules.NewWorkspace(store, request!.Value<string>("businessName")!, request.Value<string>("email")!,
                BillingPlans.Workspace, settings.MonthlyPriceFor(BillingPlans.Workspace), "self-setup", inviteId, DateTimeOffset.UtcNow);
            business["selfSetup"] = true; business["billingLiveMode"] = stripe.LiveMode;
            business["ownerName"] = request.Value<string>("name");
            if (request.Value<string>("phone") is { Length: > 0 } phone) business["ownerPhone"] = phone;
            using var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(business).CreateItem(invite)
                .CreateItem(store.Audit("self-setup", "self-setup-started", businessId)).ExecuteAsync(ct);
            // Two tabs opened the link at once, and the other one created the workspace.
            if (!result.Any(r => r.StatusCode == HttpStatusCode.Conflict)) CosmosStore.Check(result);
            return Results.Ok(new { workspace = businessId });
        });
    }
}
