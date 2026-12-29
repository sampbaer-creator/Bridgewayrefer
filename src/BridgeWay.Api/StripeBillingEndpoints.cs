using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Azure.Cosmos;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

public static class StripeBillingEndpoints
{
    public static DateTimeOffset? RenewalAt(JObject subscription)
    {
        var seconds = subscription.Value<long?>("current_period_end");
        if (seconds is null)
        {
            seconds = (subscription["items"]?["data"] as JArray)?
                .OfType<JObject>()
                .Select(item => item.Value<long?>("current_period_end"))
                .Where(value => value.HasValue)
                .Select(value => value!.Value)
                .DefaultIfEmpty()
                .Max();
            if (seconds == 0) seconds = null;
        }
        if (seconds is null or <= 0) return null;
        try { return DateTimeOffset.FromUnixTimeSeconds(seconds.Value); }
        catch (ArgumentOutOfRangeException) { return null; }
    }

    public static bool IsTerminal(string? status) => status is "canceled" or "incomplete_expired";

    public static bool MatchesReplacementCheckout(JObject session, string sessionId, string businessId, string customerId, string subscriptionId, bool liveMode = false) =>
        session.Value<string>("id") == sessionId &&
        session.Value<bool?>("livemode") == liveMode &&
        session.Value<string>("mode") == "subscription" &&
        session.Value<string>("status") == "complete" &&
        session.Value<string>("client_reference_id") == businessId &&
        session.Value<string>("customer") == customerId &&
        session.Value<string>("subscription") == subscriptionId;

    public static void ApplySubscription(JObject business, JObject subscription, Settings settings, DateTimeOffset now)
    {
        var subscriptionId = subscription.Value<string>("id");
        var newSubscription = business.Value<string>("stripeSubscriptionId") != subscriptionId;
        business["stripeSubscriptionId"] = subscriptionId;
        if (subscription.Value<bool?>("livemode") is bool liveMode) business["billingLiveMode"] = liveMode;
        var status = subscription.Value<string>("status") ?? "unknown";
        business["billingStatus"] = status;
        var priceId = (subscription["items"]?["data"] as JArray)?.OfType<JObject>().Select(item => item["price"]?.Value<string>("id")).FirstOrDefault(id => !string.IsNullOrWhiteSpace(id));
        var subscriptionPlan = settings.PlanForPrice(priceId) ?? subscription["metadata"]?.Value<string>("plan");
        if (subscriptionPlan is BillingPlans.Workspace or BillingPlans.ManagedCalling)
        {
            business["subscriptionPlan"] = subscriptionPlan; business["selectedPlan"] = subscriptionPlan;
            business["monthlyPriceUsd"] = settings.MonthlyPriceFor(subscriptionPlan);
            if (!string.IsNullOrWhiteSpace(priceId)) business["subscriptionPriceId"] = priceId;
        }
        var pricing = SubscriptionQuantity.FromStripe(subscription);
        business["billedLocations"] = pricing is null ? JValue.CreateNull() : new JValue(pricing.Quantity);
        business["billingUnitAmountCents"] = pricing is null ? JValue.CreateNull() : new JValue(pricing.UnitAmountCents);
        business["billingDiscountCents"] = SubscriptionDiscount.ActiveCents(subscription);
        if (business.Value<bool?>("customerSignup") == true && (status is "active" or "trialing"))
            business["signupCompleted"] = true;
        business["billingCancelAtPeriodEnd"] = subscription.Value<bool?>("cancel_at_period_end") ?? false;
        var periodEnd = RenewalAt(subscription);
        business["billingRenewalAt"] = periodEnd is null ? JValue.CreateNull() : periodEnd.Value.ToString("O");
        business["billingUpdatedAt"] = now.ToString("O");
        // Events for the existing subscription must leave a pending replacement checkout intact.
        if (newSubscription)
        {
            business.Remove("checkoutSessionId");
            business.Remove("checkoutSessionPlan");
            business.Remove("checkoutSessionUrl");
            business.Remove("checkoutSessionExpiresAt");
        }
    }

    static async Task<IResult> RecordAnomaly(CosmosStore store, string eventId, string eventType, bool liveMode, string reason, CancellationToken ct)
    {
        var id = "stripe-anomaly-" + EventHash(eventId);
        var doc = store.Document("stripe-webhook-anomaly", id, CosmosStore.PlatformPartition);
        doc["eventType"] = eventType;
        doc["reason"] = reason;
        doc["liveMode"] = liveMode;
        doc["ttl"] = -1;
        try
        {
            await store.Operations.CreateItemAsync(doc, new PartitionKey(CosmosStore.PlatformPartition), cancellationToken: ct);
        }
        catch (CosmosException e) when (e.StatusCode == HttpStatusCode.Conflict)
        {
            // An earlier delivery already persisted this event's anomaly.
        }
        catch (CosmosException)
        {
            return Results.StatusCode(503);
        }
        return Results.Ok(new { received = true });
    }

    static string EventHash(string eventId) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(eventId))).ToLowerInvariant();

    public static void MapStripeWebhook(this WebApplication app)
    {
        app.MapPost("/api/stripe/webhook", async (HttpRequest request, CosmosStore store, StripeBillingService stripe, Settings settings, CancellationToken ct) =>
        {
            if (!settings.StripeConfigured || !stripe.KeyReady) return Results.StatusCode(503);
            const int maxWebhookBytes = 512 * 1024;
            if (request.ContentLength is > maxWebhookBytes) return Results.StatusCode(413);

            using var buffer = new MemoryStream();
            var chunk = new byte[16 * 1024];
            while (true)
            {
                var remaining = maxWebhookBytes - (int)buffer.Length;
                var read = await request.Body.ReadAsync(chunk.AsMemory(0, Math.Min(chunk.Length, remaining + 1)), ct);
                if (read == 0) break;
                if (read > remaining) return Results.StatusCode(413);
                buffer.Write(chunk, 0, read);
            }

            var rawBody = buffer.ToArray();
            if (!StripeWebhookSignature.Verify(rawBody, request.Headers["Stripe-Signature"].FirstOrDefault(), settings.StripeWebhookSecret)) return Results.Unauthorized();
            JObject payload;
            try { payload = JObject.Parse(Encoding.UTF8.GetString(rawBody)); } catch (Newtonsoft.Json.JsonException) { return Results.BadRequest(); }
            var eventId = payload.Value<string>("id"); var eventType = payload.Value<string>("type"); var stripeObject = payload["data"]?["object"] as JObject;
            if (string.IsNullOrWhiteSpace(eventId) || eventId.Length > 200 || stripeObject is null) return Results.BadRequest();
            var handled = eventType is "checkout.session.completed" or "customer.subscription.created" or "customer.subscription.updated" or "customer.subscription.deleted" or "invoice.payment_failed" or "invoice.paid" or "checkout.session.async_payment_failed";
            if (!handled) return Results.Ok(new { received = true });

            Task<IResult> Anomaly(string reason) => RecordAnomaly(store, eventId, eventType!, stripe.LiveMode, reason, ct);
            if (payload.Value<bool?>("livemode") is bool eventLive && eventLive != stripe.LiveMode)
                return await Anomaly("event-mode-mismatch");

            var businessId = stripeObject["metadata"]?.Value<string>("businessId");
            var subscriptionToken = stripeObject["subscription"] ?? stripeObject["parent"]?["subscription_details"]?["subscription"];
            var subscriptionId = subscriptionToken?.Type == JTokenType.String ? subscriptionToken.Value<string>() : subscriptionToken?.Value<string>("id");
            if (eventType?.StartsWith("customer.subscription.", StringComparison.Ordinal) == true) subscriptionId = stripeObject.Value<string>("id");
            if (string.IsNullOrWhiteSpace(subscriptionId)) return await Anomaly("missing-subscription");

            var subscription = await stripe.GetSubscription(subscriptionId, ct);
            var subscriptionBusinessId = subscription["metadata"]?.Value<string>("businessId");
            if (subscription.Value<bool>("livemode") != stripe.LiveMode || subscription.Value<string>("id") != subscriptionId || string.IsNullOrWhiteSpace(subscriptionBusinessId) || (businessId is not null && subscriptionBusinessId != businessId) || !System.Text.RegularExpressions.Regex.IsMatch(subscriptionBusinessId, @"\A[A-Za-z0-9_-]{1,80}\z")) return await Anomaly("unverified-subscription-scope");
            businessId = subscriptionBusinessId;
            var customerToken = subscription["customer"];
            var customerId = customerToken?.Type == JTokenType.String ? customerToken.Value<string>() : customerToken?.Value<string>("id");
            if (string.IsNullOrWhiteSpace(customerId)) return await Anomaly("missing-customer");

            var businessKey = new PartitionKey(businessId);
            var idHash = EventHash(eventId);
            var eventDocumentId = "stripe-event-" + idHash;
            for (var attempt = 0; attempt < 4; attempt++)
            {
                if (await store.Read(store.Operations, eventDocumentId, businessKey, ct) is not null) return Results.Ok(new { received = true, duplicate = true });
                var business = await store.Read(store.Operations, "business", businessKey, ct);
                if (business is null || business.Value<string>("stripeCustomerId") != customerId) return await Anomaly("customer-scope-mismatch");
                var knownSubscription = business.Value<string>("stripeSubscriptionId");
                var newSubscription = knownSubscription != subscriptionId;
                if (newSubscription && !string.IsNullOrWhiteSpace(knownSubscription))
                {
                    if (!IsTerminal(business.Value<string>("billingStatus")) ||
                        business.Value<string>("checkoutSessionId") is not { Length: > 0 } sessionId)
                        return await Anomaly("unexpected-replacement-subscription");

                    var session = await stripe.GetCheckout(sessionId, ct);
                    if (!MatchesReplacementCheckout(session, sessionId, businessId, customerId, subscriptionId, stripe.LiveMode))
                        return await Anomaly("unverified-replacement-checkout");
                }
                var setupInviteId = subscription["metadata"]?.Value<string>("setupInviteId");
                if (OnboardingRules.IsPending(business) && setupInviteId is not null &&
                    setupInviteId != business.Value<string>("onboardingInviteId"))
                    return await Anomaly("superseded-setup-invite");
                var setupPending = OnboardingRules.IsPending(business) || BusinessRules.SignupPending(business);
                ApplySubscription(business, subscription, settings, DateTimeOffset.UtcNow);
                // Admin-led onboarding: grant the bound owner Admin access only now, from the verified webhook.
                JObject? ownerMembership = null;
                if (OnboardingRules.IsPending(business) && business.Value<string>("ownerOid") is { Length: > 0 } ownerOid && business.Value<string>("ownerTenant") is { Length: > 0 } ownerTenant)
                {
                    var existingMember = await store.Read(store.Operations, CosmosStore.MembershipId(ownerTenant, ownerOid), businessKey, ct);
                    store.UseBusiness(businessId);
                    ownerMembership = OnboardingRules.ApplyActivation(business, existingMember, store, DateTimeOffset.UtcNow);
                }
                var eventDoc = new JObject { ["id"] = eventDocumentId, ["businessId"] = businessId, ["type"] = "stripe-event", ["eventId"] = eventId, ["eventType"] = eventType, ["createdAt"] = DateTimeOffset.UtcNow.ToString("O"), ["ttl"] = 7776000 };
                var pending = store.Operations.CreateTransactionalBatch(businessKey)
                    .CreateItem(eventDoc)
                    .ReplaceItem("business", business, new TransactionalBatchItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") });
                if (ownerMembership is not null)
                    pending.CreateItem(ownerMembership).CreateItem(store.Audit("stripe-webhook", "onboarding-owner-activated", businessId));
                if (setupPending && !OnboardingRules.IsPending(business) && !BusinessRules.SignupPending(business))
                {
                    store.UseBusiness(businessId);
                    if (WelcomeEmail.Create(store, settings, business) is { } welcome) pending.UpsertItem(welcome);
                }
                using var batch = await pending.ExecuteAsync(ct);
                if (batch.IsSuccessStatusCode) return Results.Ok(new { received = true });
                if (batch.Any(x => x.StatusCode is HttpStatusCode.Conflict or HttpStatusCode.PreconditionFailed)) continue;
                CosmosStore.Check(batch);
            }
            return Results.StatusCode(503);
        });
    }
}

