using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Azure.Cosmos;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>
/// Invite-only customer onboarding. A platform admin reserves a workspace and
/// sends the owner a single-use, expiring link. The owner signs in, the server binds that identity and
/// the business to a Stripe Checkout Session, and only a verified Stripe webhook grants the owner an
/// Admin membership (see <see cref="OnboardingRules.ApplyActivation"/>).
/// </summary>
public static class OnboardingRules
{
    public const string Corporate = "corporate";
    public const string AwaitingPayment = "AwaitingPayment";
    public const string ManualFollowUp = "ManualFollowUp";
    public const string Active = "Active";
    public const string NeedsAttention = "NeedsAttention";
    public const int LinkDays = 14;

    public static string NormalizePlan(string? plan) => plan switch
    {
        BillingPlans.Workspace or BillingPlans.ManagedCalling or Corporate => plan,
        _ => throw new ApiError(400, "Choose Workspace, Managed Calling, or Corporate/Custom."),
    };

    /// <summary>Only the SHA-256 of the 256-bit token is stored; the raw token exists only in the owner's link.</summary>
    public static string? InviteId(string? token) =>
        token is not null && Regex.IsMatch(token, @"\A[0-9a-f]{64}\z")
            ? "onboarding-invite-" + Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(token))).ToLowerInvariant()
            : null;

    public static (string Token, string Id) NewToken()
    {
        var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
        return (token, InviteId(token)!);
    }

    public static string Link(Settings settings, string businessId, string token) =>
        settings.PublicOrigin + "/onboard#token=" + token + "&workspace=" + Uri.EscapeDataString(businessId);

    public static bool IsPending(JObject? business) =>
        business?.Value<bool?>("adminOnboarding") == true && business.Value<string>("onboardingStatus") != Active;

    /// <summary>The link is usable only if it is the business's current invite, still pending and unexpired.</summary>
    public static bool IsUsableInvite(JObject? invite, JObject? business, string businessId, DateTimeOffset now) =>
        invite?.Value<string>("type") == "onboarding-invite" &&
        string.Equals(invite.Value<string>("businessId"), businessId, StringComparison.Ordinal) &&
        invite.Value<string>("state") == "Pending" &&
        business?.Value<bool?>("adminOnboarding") == true &&
        string.Equals(business.Value<string>("onboardingInviteId"), invite.Value<string>("id"), StringComparison.Ordinal) &&
        DateTimeOffset.TryParse(invite.Value<string>("expiresAt"), out var expires) && expires > now;

    /// <summary>The signed-in account must be the invited owner and, once bound, the same identity.</summary>
    public static bool OwnerMatches(JObject business, string email, string tenant, string oid)
    {
        if (!string.Equals(business.Value<string>("ownerEmail")?.Trim(), email.Trim(), StringComparison.OrdinalIgnoreCase)) return false;
        var boundOid = business.Value<string>("ownerOid");
        return string.IsNullOrEmpty(boundOid) ||
            (string.Equals(boundOid, oid, StringComparison.OrdinalIgnoreCase) && string.Equals(business.Value<string>("ownerTenant"), tenant, StringComparison.OrdinalIgnoreCase));
    }

    /// <summary>
    /// Called by the verified Stripe webhook after the subscription is applied. Returns the owner membership to
    /// create (or null) and marks the business active. Payment must be active or trialing, on the plan the admin
    /// chose, for a business whose owner identity was bound before Checkout. A free workspace has no subscription and
    /// is activated directly by its invited owner.
    /// </summary>
    public static JObject? ApplyActivation(JObject business, JObject? existingMembership, CosmosStore store, DateTimeOffset now, bool free = false)
    {
        if (business.Value<bool?>("adminOnboarding") != true || business.Value<string>("onboardingStatus") == Active) return null;
        var status = business.Value<string>("billingStatus");
        if (!free && status is not ("active" or "trialing")) return null;
        var businessId = business.Value<string>("businessId")!;
        var tenant = business.Value<string>("ownerTenant"); var oid = business.Value<string>("ownerOid");
        if (string.IsNullOrWhiteSpace(tenant) || string.IsNullOrWhiteSpace(oid) ||
            !free && business.Value<string>("subscriptionPlan") != business.Value<string>("onboardingPlan"))
        {
            business["onboardingStatus"] = NeedsAttention;
            return null;
        }
        business["onboardingStatus"] = Active;
        business["onboardingCompletedAt"] = now.ToString("O");
        business["signupCompleted"] = true;
        if (business["cardRequest"]?.Value<string>("logoUrl") is { Length: > 0 } logo &&
            string.IsNullOrWhiteSpace(business.Value<string>("logoUrl")))
            business["logoUrl"] = logo;
        if (existingMembership is not null) return null;
        return store.Membership(businessId, tenant, oid, business.Value<string>("ownerEmail") ?? "", "Admin", businessName: business.Value<string>("name") ?? businessId);
    }

    public static string DisplayStatus(JObject business, DateTimeOffset now)
    {
        var state = business.Value<string>("onboardingStatus");
        if (state == ManualFollowUp) return "Manual follow-up";
        if (state == Active) return "Owner account connected";
        if (state == NeedsAttention) return "Needs attention";
        var billing = business.Value<string>("billingStatus");
        if (billing is "active" or "trialing") return "Payment confirmed";
        if (billing is "past_due" or "unpaid" or "incomplete" or "canceled" or "incomplete_expired") return "Needs attention";
        if (DateTimeOffset.TryParse(business.Value<string>("onboardingLinkExpiresAt"), out var expires) && expires <= now) return "Link expired";
        return business.Value<string>("onboardingDetailsConfirmedAt") is null ? "Waiting to start" : "Awaiting payment";
    }
}

public sealed record OnboardingCreate(string OwnerEmail, string? Plan, bool SendEmail = true, int? MonthlyPriceUsd = null, int? DiscountMonths = null);
public sealed record OnboardingLinkRequest(bool SendEmail = true);
public sealed record OnboardingRedeem(string? Workspace, string? Token, bool ConfirmDetails = false, OnboardingDetails? Details = null);
public sealed record OnboardingDetails(string? FirstName, string? LastName, string? Phone, string? BusinessName, string? Industry, string? Specialty, string? Material, int Quantity, string? Finish, string? Logo);

public static class OnboardingEndpoints
{
    static readonly Regex BusinessIdPattern = new(@"\A[A-Za-z0-9_-]{1,80}\z", RegexOptions.Compiled);
    static string Actor(HttpContext ctx) => (SalesAccess.Current(ctx) is null ? "platform:" : "sales:") + (ctx.User.FindFirstValue("oid") ?? "unknown");

    /// <summary>A platform admin manages every customer; a salesperson only the ones they added.</summary>
    static bool CanManage(HttpContext ctx, JObject business) => SalesAccess.Current(ctx) is null || business.Value<string>("createdBy") == Actor(ctx);

    static string PlanLabel(string plan) => plan switch { BillingPlans.ManagedCalling => "Managed Calling", OnboardingRules.Corporate => "Corporate/Custom", _ => "Workspace" };

    static async Task RequirePaidPlanReady(string plan, Settings settings, StripeBillingService stripe, CancellationToken ct)
    {
        if (!settings.StripeConfigured)
            throw new ApiError(503, "Stripe is not configured. Set Bridgewayrefer:StripeSecretKey, Bridgewayrefer:StripePriceId and Bridgewayrefer:StripeWebhookSecret.");
        if (!stripe.KeyReady)
            throw new ApiError(503, "The Stripe key is a test key and test mode is not allowed here (Bridgewayrefer:AllowStripeTestMode).");
        if (plan == BillingPlans.ManagedCalling && !settings.ManagedCallingConfigured)
            throw new ApiError(503, "Managed Calling is not configured. Set Bridgewayrefer:ManagedCallingStripePriceId to a $400/month Stripe Price.");
        RequireIdentity(settings);
        await stripe.ValidatePrice(plan, ct);
    }

    static void RequireIdentity(Settings settings)
    {
        if (!settings.IdentityConfigured)
            throw new ApiError(503, "Owner sign-in is not configured. Set the Microsoft identity settings (TenantId, ClientId, ClientSecret).");
    }

    static bool IsFree(JObject business, Settings settings) =>
        SubscriptionDiscount.FromBusiness(business, settings.MonthlyPriceFor(business.Value<string>("onboardingPlan")!))?.IsFree == true;

    /// <summary>Opens a workspace an admin priced at $0. The caller has verified the invited owner and the link.</summary>
    static async Task ActivateFree(JObject business, OnboardingDetails? details, string tenant, string oid, CosmosStore store, BusinessLogoStorage logos, CancellationToken ct)
    {
        await ApplyDetails(business, details ?? throw new ApiError(400, "Enter your office and NFC card details."), logos, ct);
        var now = DateTimeOffset.UtcNow;
        business["ownerOid"] = oid; business["ownerTenant"] = tenant;
        business["onboardingDetailsConfirmedAt"] = now.ToString("O");
        business["billingExempt"] = true;
        var membership = OnboardingRules.ApplyActivation(business, await store.Read(CosmosStore.MembershipId(tenant, oid), ct), store, now, free: true);
        var office = await store.Read("office-main", ct) ?? store.Document("office", "office-main");
        office["name"] = business["officeName"]!.DeepClone(); office["active"] = true;
        var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey)
            .ReplaceItem("business", business, new TransactionalBatchItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") })
            .UpsertItem(office).CreateItem(store.Audit(oid, "onboarding-free-activated", store.BusinessId));
        if (membership is not null) batch.CreateItem(membership);
        using var result = await batch.ExecuteAsync(ct);
        if (result.Any(r => r.StatusCode is HttpStatusCode.PreconditionFailed or HttpStatusCode.Conflict)) throw new ApiError(409, "This setup link changed. Refresh and try again.");
        CosmosStore.Check(result);
    }

    /// <summary>Sends the onboarding link. Returns "sent", "failed" or "not_configured" so the admin sees the real outcome.</summary>
    static async Task<string> EmailLink(Settings settings, EmailDeliveryService emailDelivery, ILogger logger, string to, string? ownerName, string plan, string price, string url, bool free)
    {
        if (!settings.EmailDeliveryConfigured) return "not_configured";
        try
        {
            var message = new MimeKit.MimeMessage();
            var useBrandedSender = settings.CloudflareEmailSendingConfigured;
            message.From.Add(MimeKit.MailboxAddress.Parse(useBrandedSender ? settings.OnboardingFromAddress : settings.SmtpUsername));
            if (useBrandedSender) message.ReplyTo.Add(MimeKit.MailboxAddress.Parse(settings.SupportFromAddress));
            message.To.Add(MimeKit.MailboxAddress.Parse(to));
            var testMode = !free && StripeBillingService.IsTestKey(settings.StripeSecretKey);
            message.Subject = (testMode ? "[TEST] " : "") + "Set up your BridgeWay workspace";
            message.Body = new MimeKit.TextPart("plain")
            {
                Text = string.Join(Environment.NewLine,
                    (string.IsNullOrWhiteSpace(ownerName) ? "Hello," : "Hi " + ownerName + ","), "",
                    "You have been invited to set up a BridgeWay workspace.", "",
                    "Plan: " + PlanLabel(plan), "Price: " + price, "",
                    testMode ? "This is a Stripe sandbox invitation. Use a Stripe test card; no real payment will be collected." : "",
                    "Open this link, sign in with this email address (" + to + "), add your office details" + (free ? " and choose your NFC cards" : ", choose your NFC cards, and complete payment") + " to open your dashboard:",
                    url, "", "The link expires in " + OnboardingRules.LinkDays + " days. Do not forward it.")
            };
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            await emailDelivery.Send(message, timeout.Token);
            return "sent";
        }
        catch (Exception e) { logger.LogWarning("Onboarding email failed ({Error}).", e.GetType().Name); return "failed"; }
    }

    /// <summary>Expires an open Checkout so a superseded link cannot be paid. Returns false if it was already paid.</summary>
    static async Task<bool> RetireCheckout(JObject business, StripeBillingService stripe, CancellationToken ct)
    {
        var sessionId = business.Value<string>("checkoutSessionId");
        if (sessionId is null && business.Value<int?>("onboardingCheckoutAttempts") > 0)
            throw new ApiError(409, "Checkout preparation is incomplete. Ask the owner to retry the current link first.");
        if (string.IsNullOrWhiteSpace(sessionId)) return true;
        var session = await stripe.GetCheckout(sessionId, ct);
        if (session.Value<string>("status") == "complete") return false;
        if (session.Value<string>("status") == "open") await stripe.ExpireCheckout(sessionId, ct);
        foreach (var field in new[] { "checkoutSessionId", "checkoutSessionPlan", "checkoutSessionUrl", "checkoutSessionExpiresAt", "checkoutSessionInviteId" }) business.Remove(field);
        return true;
    }

    static object Row(JObject b, DateTimeOffset now, Settings settings) => new
    {
        priceLabel = b.Value<string>("onboardingPlan") is BillingPlans.Workspace or BillingPlans.ManagedCalling ? SubscriptionDiscount.LabelFor(b, settings.MonthlyPriceFor(b.Value<string>("onboardingPlan")!)) : null,
        discounted = b.Value<int?>("discountedMonthlyUsd") is not null,
        businessId = b.Value<string>("businessId"), name = b.Value<string>("name"), ownerEmail = b.Value<string>("ownerEmail"), ownerName = b.Value<string>("ownerName"), notes = b.Value<string>("onboardingNotes"),
        testMode = b.Value<bool?>("billingLiveMode") == false, plan = b.Value<string>("onboardingPlan"), status = OnboardingRules.DisplayStatus(b, now), billingStatus = b.Value<string>("billingStatus"),
        createdAt = b.Value<string>("createdAt"), linkExpiresAt = b.Value<string>("onboardingLinkExpiresAt"),
        ownerSignedIn = !string.IsNullOrEmpty(b.Value<string>("ownerOid")), lastEmail = b.Value<string>("onboardingLastEmail"),
        canIssueLink = b.Value<string>("onboardingPlan") != OnboardingRules.Corporate && b.Value<string>("onboardingStatus") is OnboardingRules.AwaitingPayment or OnboardingRules.NeedsAttention,
        readyToEngrave = b.Value<bool?>("billingExempt") == true || b.Value<string>("billingStatus") == "active" && b.Value<bool?>("billingCancelAtPeriodEnd") != true,
        cardRequest = b.Value<string>("onboardingStatus") == OnboardingRules.Active ? b["cardRequest"] : null,
        etag = b.Value<string>("_etag"), salesEmail = b.Value<string>("salesEmail"),
    };

    public static void MapCustomerOnboarding(this WebApplication app, Settings settings)
    {
        // ---------- Platform admin ----------
        var admin = app.MapGroup("/api/admin/onboarding");
        admin.AddEndpointFilter((context, next) => SalesAccess.AllowSales(context, next, settings));

        admin.MapGet("", async (HttpContext ctx, CosmosStore store, StripeBillingService stripe, CancellationToken ct) =>
        {
            var now = DateTimeOffset.UtcNow;
            var rows = (await store.AllBusinesses(ct)).Where(b => b.Value<bool?>("adminOnboarding") == true && b.Value<string>("deletedAt") is null && CanManage(ctx, b))
                .OrderByDescending(b => b.Value<string>("createdAt"), StringComparer.Ordinal).Select(b => Row(b, now, settings));
            return Results.Ok(new
            {
                customers = rows,
                config = new { listPrices = new { workspace = settings.MonthlyPriceFor(BillingPlans.Workspace), managedCalling = settings.MonthlyPriceFor(BillingPlans.ManagedCalling) }, stripe = settings.StripeConfigured && stripe.KeyReady, testMode = stripe.TestMode && settings.AllowStripeTestMode, stripeIssue = stripe.TestMode && !settings.AllowStripeTestMode ? "test_key" : null, managedCalling = settings.ManagedCallingConfigured, email = settings.EmailDeliveryConfigured, identity = settings.IdentityConfigured },
            });
        });

        admin.MapPost("", async (OnboardingCreate data, HttpContext ctx, CosmosStore store, StripeBillingService stripe, EmailDeliveryService emailDelivery, ILoggerFactory loggers, CancellationToken ct) =>
        {
            const string name = "Setup invitation";
            var ownerEmail = data.OwnerEmail?.Trim().ToLowerInvariant() ?? "";
            if (!Endpoints.ValidEmail(ownerEmail)) throw new ApiError(400, "Enter the owner's email address.");
            var plan = OnboardingRules.NormalizePlan(data.Plan);
            if (plan == OnboardingRules.Corporate) throw new ApiError(400, "Choose a subscription plan for the setup link.");
            var listPrice = settings.MonthlyPriceFor(plan);
            var discount = SubscriptionDiscount.Create(listPrice, data.MonthlyPriceUsd, data.DiscountMonths);
            if (SalesAccess.Current(ctx) is { } seller)
            {
                SalesAccess.RequirePrice(seller, plan, listPrice, data.MonthlyPriceUsd);
                if (!await store.Allow("sales-link-" + Actor(ctx), 30, ct)) throw new ApiError(429, "Please wait before sending more setup links.");
            }
            var free = discount?.IsFree == true;
            if (free) RequireIdentity(settings);
            else await RequirePaidPlanReady(plan, settings, stripe, ct);

            var businessId = "biz-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(12)).ToLowerInvariant();
            store.UseBusiness(businessId);
            var now = DateTimeOffset.UtcNow;
            var business = store.Document("business", "business");
            business["name"] = name; business["officeName"] = name; business["welcomeText"] = "Share a few details and our team will be in touch.";
            business["acceptReferrals"] = true; business["suspended"] = false; business["billingExempt"] = false; business["billingStatus"] = "not_configured";
            business["alertEmail"] = ownerEmail; business["createdBy"] = Actor(ctx);
            if (SalesAccess.Current(ctx) is { } soldBy) business["salesEmail"] = soldBy["email"]!.DeepClone();
            business["adminOnboarding"] = true; business["ownerEmail"] = ownerEmail; business["onboardingPlan"] = plan;
            business["onboardingStatus"] = OnboardingRules.AwaitingPayment;
            business["selectedPlan"] = plan; business["monthlyPriceUsd"] = listPrice;
            if (discount is not null)
            {
                business["discountedMonthlyUsd"] = discount.PriceUsd;
                if (discount.Months is int months) business["discountMonths"] = months;
            }
            // A free workspace belongs to neither Stripe mode, so it keeps working when billing goes live.
            if (!free) business["billingLiveMode"] = stripe.LiveMode;

            var (token, inviteId) = OnboardingRules.NewToken();
            var invite = store.Document("onboarding-invite", inviteId);
            invite["state"] = "Pending"; invite["expiresAt"] = now.AddDays(OnboardingRules.LinkDays).ToString("O"); invite["createdBy"] = Actor(ctx);
            business["onboardingInviteId"] = inviteId; business["onboardingLinkExpiresAt"] = invite["expiresAt"]!.DeepClone();
            using (var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(business).CreateItem(invite)
                .CreateItem(store.Audit(Actor(ctx), "platform-issue-setup-link", businessId)).ExecuteAsync(ct)) CosmosStore.Check(result);

            var url = OnboardingRules.Link(settings, businessId, token);
            var email = data.SendEmail ? await EmailLink(settings, emailDelivery, loggers.CreateLogger("Onboarding"), ownerEmail, null, plan, SubscriptionDiscount.LabelFor(business, listPrice), url, free) : "skipped";
            if (email != "skipped") await RecordEmail(store, businessId, email, ct);
            return Results.Json(new { businessId, name, plan, link = url, email }, statusCode: 201);
        });

        // Issues a new link (and optionally emails it). The previous link and any open Checkout stop working.
        admin.MapPost("/{businessId}/link", async (string businessId, OnboardingLinkRequest data, HttpContext ctx, CosmosStore store, StripeBillingService stripe, EmailDeliveryService emailDelivery, ILoggerFactory loggers, CancellationToken ct) =>
        {
            if (!BusinessIdPattern.IsMatch(businessId)) throw new ApiError(404, "Customer not found.");
            store.UseBusiness(businessId);
            var business = await store.Business(businessId, ct);
            if (business is null || business.Value<bool?>("adminOnboarding") != true || business.Value<string>("deletedAt") is not null || !CanManage(ctx, business)) throw new ApiError(404, "Customer not found.");
            var plan = business.Value<string>("onboardingPlan") ?? "";
            if (plan == OnboardingRules.Corporate) throw new ApiError(409, "Corporate/Custom customers are handled by manual follow-up, not a payment link.");
            if (business.Value<string>("onboardingStatus") == OnboardingRules.Active) throw new ApiError(409, "This customer has already paid and connected their account.");
            if (business.Value<string>("billingStatus") is "active" or "trialing") throw new ApiError(409, "Payment is already confirmed for this customer.");
            var free = IsFree(business, settings);
            if (free) RequireIdentity(settings);
            else await RequirePaidPlanReady(plan, settings, stripe, ct);
            if (!await RetireCheckout(business, stripe, ct)) throw new ApiError(409, "The current Checkout was already paid. Wait for Stripe to confirm it.");

            var now = DateTimeOffset.UtcNow;
            var oldInvite = business.Value<string>("onboardingInviteId") is { Length: > 0 } oldId ? await store.Read(oldId, ct) : null;
            var (token, inviteId) = OnboardingRules.NewToken();
            var invite = store.Document("onboarding-invite", inviteId); invite["state"] = "Pending"; invite["expiresAt"] = now.AddDays(OnboardingRules.LinkDays).ToString("O"); invite["createdBy"] = Actor(ctx);
            business["onboardingInviteId"] = inviteId; business["onboardingLinkExpiresAt"] = invite["expiresAt"]!.DeepClone();
            business["onboardingStatus"] = OnboardingRules.AwaitingPayment;
            // A new link may go to a corrected owner account, so release the previous identity binding.
            business.Remove("ownerOid"); business.Remove("ownerTenant");
            business.Remove("onboardingDetailsConfirmedAt"); business.Remove("onboardingCheckoutAttempts");
            var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem("business", business, new TransactionalBatchItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") })
                .CreateItem(invite).CreateItem(store.Audit(Actor(ctx), "platform-onboarding-new-link", businessId));
            if (oldInvite is not null) { oldInvite["state"] = "Superseded"; oldInvite["supersededAt"] = now.ToString("O"); batch.ReplaceItem(oldInvite.Value<string>("id")!, oldInvite, new TransactionalBatchItemRequestOptions { IfMatchEtag = oldInvite.Value<string>("_etag") }); }
            using (var result = await batch.ExecuteAsync(ct))
            {
                if (result.Any(r => r.StatusCode == HttpStatusCode.PreconditionFailed)) throw new ApiError(409, "This customer changed while the link was being issued. Refresh and try again.");
                CosmosStore.Check(result);
            }
            var url = OnboardingRules.Link(settings, businessId, token);
            var email = data.SendEmail ? await EmailLink(settings, emailDelivery, loggers.CreateLogger("Onboarding"), business.Value<string>("ownerEmail")!, business.Value<string>("ownerName"), plan, SubscriptionDiscount.LabelFor(business, settings.MonthlyPriceFor(plan)), url, free) : "skipped";
            if (email != "skipped") await RecordEmail(store, businessId, email, ct);
            return Results.Ok(new { businessId, link = url, email });
        });

        // ---------- Invited owner ----------
        app.MapPost("/api/onboarding/status", async (OnboardingRedeem data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            var (business, _, _, _) = await Redeem(data, ctx, store, settings, ct);
            var active = business.Value<string>("onboardingStatus") == OnboardingRules.Active;
            return Results.Ok(new
            {
                detailsSaved = business.Value<string>("onboardingDetailsConfirmedAt") is not null,
                businessName = business.Value<string>("name") == "Setup invitation" ? null : business.Value<string>("name"), ownerName = business.Value<string>("ownerName"),
                ownerEmail = business.Value<string>("ownerEmail"), alertEmail = business.Value<string>("alertEmail"),
                industry = business.Value<string>("industry"), specialty = business.Value<string>("specialty"),
                monthlyPriceUsd = settings.MonthlyPriceFor(business.Value<string>("onboardingPlan")!),
                priceLabel = SubscriptionDiscount.LabelFor(business, settings.MonthlyPriceFor(business.Value<string>("onboardingPlan")!)),
                free = IsFree(business, settings),
                testMode = business.Value<bool?>("billingLiveMode") == false, plan = business.Value<string>("onboardingPlan"), status = active ? "active" : "awaiting_payment",
                paymentConfirmed = business.Value<string>("billingStatus") is "active" or "trialing",
            });
        });

        app.MapPost("/api/onboarding/checkout", async (HttpContext ctx, CosmosStore store, StripeBillingService stripe, BusinessLogoStorage logos, CancellationToken ct) =>
        {
            var sizeLimit = ctx.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>();
            if (sizeLimit is { IsReadOnly: false }) sizeLimit.MaxRequestBodySize = BusinessLogoStorage.MaxRequestBytes;
            var data = await ctx.Request.ReadFromJsonAsync<OnboardingRedeem>(ct) ?? throw new ApiError(400, "Enter your setup details.");
            var (business, tenant, oid, inviteId) = await Redeem(data, ctx, store, settings, ct);
            if (business.Value<string>("onboardingStatus") == OnboardingRules.Active) return Results.Ok(new { active = true });
            if (business.Value<string>("billingStatus") is "active" or "trialing") return Results.Ok(new { paymentConfirmed = true });
            if (!data.ConfirmDetails) throw new ApiError(400, "Confirm your business details before continuing to payment.");
            var plan = business.Value<string>("onboardingPlan")!;
            if (IsFree(business, settings))
            {
                await ActivateFree(business, data.Details, tenant, oid, store, logos, ct);
                return Results.Ok(new { active = true });
            }
            if (!settings.StripeConfigured || !stripe.KeyReady) throw new ApiError(503, "Payment is not available right now. Contact BridgeWay.");
            var now = DateTimeOffset.UtcNow;
            if (business.Value<string>("checkoutSessionUrl") is string openUrl && business.Value<string>("checkoutSessionInviteId") == inviteId &&
                DateTimeOffset.TryParse(business.Value<string>("checkoutSessionExpiresAt"), out var expires) && expires > now)
                return Results.Ok(new { url = openUrl });

            if (business.Value<string>("checkoutSessionId") is { Length: > 0 } previousId)
            {
                var previous = await stripe.GetCheckout(previousId, ct);
                if (previous.Value<string>("status") == "complete") return Results.Ok(new { paymentConfirmed = true });
                if (previous.Value<string>("status") != "expired")
                    throw new ApiError(409, "Checkout is already open. Try again in a moment.");
            }

            var businessId = store.BusinessId;
            var attempt = business.Value<int?>("onboardingCheckoutAttempts") ?? 0;
            var hasSavedDetails = business.Value<string>("onboardingDetailsConfirmedAt") is not null;
            if (!hasSavedDetails || business.Value<string>("checkoutSessionId") is not null)
            {
                if (!hasSavedDetails)
                {
                    var details = data.Details ?? throw new ApiError(400, "Enter your office and NFC card details.");
                    await ApplyDetails(business, details, logos, ct);
                }
                attempt++;
                business["ownerOid"] = oid; business["ownerTenant"] = tenant;
                business["onboardingDetailsConfirmedAt"] = now.ToString("O");
                business["onboardingCheckoutAttempts"] = attempt;
                business.Remove("checkoutSessionId"); business.Remove("checkoutSessionUrl");
                var office = await store.Read("office-main", ct) ?? store.Document("office", "office-main");
                office["name"] = business["officeName"]!.DeepClone(); office["active"] = true;
                using var saved = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                    .ReplaceItem("business", business, new TransactionalBatchItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") })
                    .UpsertItem(office).ExecuteAsync(ct);
                if (!saved.IsSuccessStatusCode && saved.Any(r => r.StatusCode is HttpStatusCode.PreconditionFailed or HttpStatusCode.Conflict))
                    throw new ApiError(409, "Checkout is already being prepared. Try again in a moment.");
                CosmosStore.Check(saved);
                business["_etag"] = saved[0].ETag;
            }
            if (business.Value<string>("stripeCustomerId") is not { Length: > 0 })
            {
                business["stripeCustomerId"] = await stripe.CreateCustomer(businessId, business.Value<string>("name")!, "bridgeway-customer-" + businessId, ct, business.Value<string>("ownerEmail"));
                var saved = await store.Operations.ReplaceItemAsync(business, "business", store.BusinessKey, new ItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") }, ct);
                business["_etag"] = saved.ETag;
            }
            var metadata = new Dictionary<string, string> { ["onboarding"] = "admin", ["setupInviteId"] = inviteId };
            string? couponId = null;
            if (SubscriptionDiscount.FromBusiness(business, settings.MonthlyPriceFor(plan)) is { } discount)
            {
                couponId = await stripe.CreateCoupon(businessId, discount, "bridgeway-coupon-" + businessId + "-" + attempt, ct);
                metadata["discountCents"] = discount.AmountOffCents.ToString(System.Globalization.CultureInfo.InvariantCulture);
            }
            var session = await stripe.CreateCheckout(businessId, business.Value<string>("name") ?? businessId, business.Value<string>("stripeCustomerId")!, plan,
                settings.PublicOrigin + "/onboard?checkout=success", settings.PublicOrigin + "/onboard?checkout=cancelled",
                "bridgeway-onboard-" + businessId + "-" + attempt, ct,
                extraMetadata: metadata, adjustableLocations: false, couponId: couponId);
            var url = session.Value<string>("url") ?? throw new ApiError(503, "Stripe did not return a Checkout URL.");
            business["checkoutSessionId"] = session.Value<string>("id"); business["checkoutSessionPlan"] = plan; business["checkoutSessionUrl"] = url;
            business["checkoutSessionExpiresAt"] = DateTimeOffset.FromUnixTimeSeconds(session.Value<long>("expires_at")).ToString("O"); business["checkoutSessionInviteId"] = inviteId;
            using (var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem("business", business, new TransactionalBatchItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") })
                .CreateItem(store.Audit(oid, "onboarding-checkout", businessId)).ExecuteAsync(ct))
            {
                if (result.Any(r => r.StatusCode == HttpStatusCode.PreconditionFailed)) throw new ApiError(409, "This setup link changed. Refresh and try again.");
                CosmosStore.Check(result);
            }
            return Results.Ok(new { url });
        });
    }

    static async Task ApplyDetails(JObject business, OnboardingDetails data, BusinessLogoStorage logos, CancellationToken ct)
    {
        static string Field(string? value, string label, int max, int min = 1)
        {
            var text = value?.Trim() ?? "";
            if (text.Length < min || text.Length > max || text.Any(char.IsControl))
                throw new ApiError(400, "Check the " + label + " field.");
            return text;
        }

        var name = Field(data.BusinessName, "office name", 120, 2);
        var owner = Field(data.FirstName, "first name", 60) + " " + Field(data.LastName, "last name", 60);
        var phone = Field(data.Phone, "phone", 40, 0);
        var specialty = Field(data.Specialty, "specialty", 120);
        var finish = Field(data.Finish, "color or finish", 60, 0);
        if (data.Industry is not ("healthcare" or "trades" or "other")) throw new ApiError(400, "Choose an industry.");
        if (data.Material is not ("metal" or "wood" or "plastic") || data.Quantity is < 1 or > 1000)
            throw new ApiError(400, "Choose a card material and a quantity between 1 and 1,000.");
        var logo = string.IsNullOrEmpty(data.Logo) ? null : await logos.Upload(data.Logo, ct);

        business["name"] = name; business["officeName"] = name; business["ownerName"] = owner;
        business["ownerPhone"] = phone; business["industry"] = data.Industry; business["specialty"] = specialty;
        business["cardRequest"] = new JObject { ["material"] = data.Material, ["quantity"] = data.Quantity, ["finish"] = finish, ["logoUrl"] = logo };
    }

    static async Task RecordEmail(CosmosStore store, string businessId, string outcome, CancellationToken ct)
    {
        for (var i = 0; i < 3; i++)
        {
            var business = await store.Business(businessId, ct); if (business is null) return;
            business["onboardingLastEmail"] = outcome + " " + DateTimeOffset.UtcNow.ToString("O");
            try { await store.Operations.ReplaceItemAsync(business, "business", new PartitionKey(businessId), new ItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") }, ct); return; }
            catch (CosmosException e) when (e.StatusCode == HttpStatusCode.PreconditionFailed) { }
        }
    }

    /// <summary>Validates the signed-in owner, the opaque token, and the business it is bound to.</summary>
    static async Task<(JObject Business, string Tenant, string Oid, string InviteId)> Redeem(OnboardingRedeem data, HttpContext ctx, CosmosStore store, Settings settings, CancellationToken ct)
    {
        if (ctx.User.Identity?.IsAuthenticated != true) throw new ApiError(401, "Sign in to continue setup.");
        var oid = ctx.User.FindFirstValue("oid"); var tenant = ctx.User.FindFirstValue("tid");
        if (string.IsNullOrWhiteSpace(oid) || string.IsNullOrWhiteSpace(tenant) || !settings.AcceptsStaffTenant(tenant)) throw new ApiError(403, "Access denied.");
        var inviteId = OnboardingRules.InviteId(data.Token);
        var businessId = data.Workspace;
        if (inviteId is null || businessId is null || !BusinessIdPattern.IsMatch(businessId)) throw new ApiError(400, "This setup link is invalid.");
        var email = (ctx.User.FindFirstValue("email") ?? ctx.User.FindFirstValue("preferred_username") ?? "").Trim().ToLowerInvariant();
        if (email.Length == 0 || (tenant == Settings.GoogleTenant && ctx.User.FindFirstValue("bridgeway_google_email_authoritative") != "true"))
            throw new ApiError(403, "Sign in with the email address that received this setup link.");
        store.UseBusiness(businessId);
        var business = await store.Business(businessId, ct);
        var invite = await store.Read(inviteId, ct);
        if (business is null || BusinessRules.IsArchived(business) || business.Value<string>("deletedAt") is not null) throw new ApiError(404, "This setup link is no longer available.");
        if (!BusinessRules.BillingModeMatches(settings, business)) throw new ApiError(409, "This invitation belongs to a different Stripe environment. Ask BridgeWay for a new invitation.");
        if (business.Value<string>("onboardingStatus") == OnboardingRules.Active)
        {
            // Already finished: let the owner continue to the dashboard, but never reveal it to anyone else.
            if (business.Value<string>("onboardingInviteId") != inviteId || invite is null) throw new ApiError(410, "This setup link has been replaced.");
            if (!OnboardingRules.OwnerMatches(business, email, tenant, oid)) throw new ApiError(403, "This setup link was sent to another account.");
            return (business, tenant, oid, inviteId);
        }
        if (!OnboardingRules.IsUsableInvite(invite, business, businessId, DateTimeOffset.UtcNow))
            throw new ApiError(410, "This setup link has expired or was replaced. Ask BridgeWay for a new link.");
        if (!OnboardingRules.OwnerMatches(business, email, tenant, oid))
            throw new ApiError(403, "This setup link was sent to another account. Sign in with the invited email address.");
        return (business, tenant, oid, inviteId);
    }
}
