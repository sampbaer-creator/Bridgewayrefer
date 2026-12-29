using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Azure.Cosmos;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
namespace BridgeWay.Api;

public static class Endpoints
{
    static IResult Json(object value) => Results.Text(JsonConvert.SerializeObject(value), "application/json");
    static string Actor(HttpContext ctx) => ctx.Items["actor"]?.ToString() ?? "unknown";
    static bool ValidLogo(string logo) => logo.Length == 0 || (logo.StartsWith("/", StringComparison.Ordinal) && !logo.StartsWith("//", StringComparison.Ordinal) && !logo.Contains("..", StringComparison.Ordinal) && !logo.Contains('\\') && !logo.Any(char.IsControl)) || (Uri.TryCreate(logo, UriKind.Absolute, out var logoUri) && logoUri.Scheme == Uri.UriSchemeHttps);
    static bool ValidCode(string? code) => code is not null && Regex.IsMatch(code, @"\A[A-Za-z0-9_-]{8,80}\z");
    public static async Task<IResult> CreateOffice(CosmosStore store, OfficeCreate data, string actor, CancellationToken ct)
    {
        var name = data.Name?.Trim() ?? "";
        if (name.Length is < 2 or > 120) throw new ApiError(400, "Enter an office name, up to 120 characters.");
        var id = "office-" + Guid.NewGuid().ToString("N");
        var office = store.Document("office", id);
        office["name"] = name;
        office["active"] = true;
        using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
            .CreateItem(store.Audit(actor, "create-office", id)).CreateItem(office).ExecuteAsync(ct);
        CosmosStore.Check(batch);
        return Results.Json(new { id, name, active = true }, statusCode: 201);
    }

    public static bool MatchesReferralRetry(JObject referral, string code) =>
        referral.Value<string>("type") == "referral" && referral.Value<bool?>("isTest") != true &&
        (referral.Value<string>("cardId") ?? referral.Value<string>("doctorCode")) == code;

    static string Address(HttpContext context) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(context.Connection.RemoteIpAddress?.ToString() ?? "unknown")));
    static void RequireAdmin(HttpContext ctx)
    {
        if (ctx.RequestServices.GetRequiredService<BusinessContext>().Role != "Admin") throw new ApiError(403, "Administrator access is required.");
    }
    internal static bool ValidEmail(string? email) => email is not null && email.Length <= 254 && Regex.IsMatch(email, @"\A[^\s@]+@[^\s@]+\.[^\s@]+\z");
    static bool IsSession(HttpContext ctx) => ctx.Request.Path.Equals("/api/staff/session", StringComparison.OrdinalIgnoreCase);
    static string? RequestedBusiness(HttpContext ctx) => ctx.Request.Headers["X-Bridgewayrefer-Business"].FirstOrDefault() ?? ctx.Request.Headers["X-BridgeWay-Business"].FirstOrDefault();

    static async Task<List<T>> ReadAll<T>(CosmosStore store, QueryDefinition query, CancellationToken ct)
    {
        var rows = new List<T>();
        using var iterator = store.Operations.GetItemQueryIterator<T>(query, requestOptions: new QueryRequestOptions { PartitionKey = store.BusinessKey });
        while (iterator.HasMoreResults) rows.AddRange(await iterator.ReadNextAsync(ct));
        return rows;
    }
    static object PatientView(JObject row) => new { id = row.Value<string>("id"), name = row.Value<string>("name"), firstName = row.Value<string>("firstName"), lastName = row.Value<string>("lastName"), email = row.Value<string>("email"), phone = row.Value<string>("phone"), notes = row.Value<string>("notes"), businessId = row.Value<string>("businessId"), officeId = row.Value<string>("officeId"), cardId = row.Value<string>("cardId"), doctorCode = row.Value<string>("doctorCode"), doctorName = row.Value<string>("doctorName"), partnerId = row.Value<string>("partnerId"), partnerName = row.Value<string>("partnerName") ?? row.Value<string>("doctorName"), ownerId = row.Value<string>("ownerId"), ownerName = row.Value<string>("ownerName"), serviceType = row.Value<string>("serviceType"), postalCode = row.Value<string>("postalCode"), status = row.Value<string>("status"), createdAt = row.Value<string>("createdAt"), updatedAt = row.Value<string>("updatedAt"), nextAction = row.Value<string>("nextAction"), nextActionAt = row.Value<string>("nextActionAt"), resolvedAt = row.Value<string>("resolvedAt"), closeReason = row.Value<string>("closeReason"), lastOutreachAt = row.Value<string>("lastOutreachAt"), lastOutreachKind = row.Value<string>("lastOutreachKind"), lastOutreachOutcome = row.Value<string>("lastOutreachOutcome"), lastReachedAt = row.Value<string>("lastReachedAt"), etag = row.Value<string>("_etag") };
    static (string Tenant, string ObjectId) RequireIdentity(HttpContext ctx, Settings settings)
    {
        if (ctx.User.Identity?.IsAuthenticated != true) throw new ApiError(401, "Please sign in.");
        var tenant = ctx.User.FindFirstValue("tid");
        var objectId = ctx.User.FindFirstValue("oid");
        if (string.IsNullOrWhiteSpace(tenant) || string.IsNullOrWhiteSpace(objectId) || !settings.AcceptsStaffTenant(tenant))
            throw new ApiError(403, "Access denied.");
        return (tenant, objectId);
    }

    internal static object PublicCard(Settings settings, JObject card, JObject? business) => new { officeName = card.Value<string>("resolvedOfficeName") ?? card.Value<string>("officeName") ?? business?.Value<string>("officeName") ?? "", partnerName = card.Value<string>("resolvedPartnerName") ?? card.Value<string>("partnerName") ?? "", welcomeText = business?.Value<string>("welcomeText") is { Length: > 0 } welcome ? welcome : card.Value<string>("welcomeText") ?? "Share a few details and our team will be in touch.", accepting = BusinessRules.AcceptsReferrals(settings, business), businessName = business?.Value<string>("name") ?? "", logoUrl = business?.Value<string>("logoUrl") ?? "", officeLogoUrl = card.Value<string>("resolvedOfficeLogoUrl") ?? "", phone = business?.Value<string>("phone") ?? "", patientForm = PatientFormDesign.Read(business) };

    public static void MapBridgeWay(this WebApplication app, Settings settings)
    {
        app.MapPost("/api/demo-requests", async (DemoRequest data, HttpContext ctx, CosmosStore store, ILoggerFactory loggers, CancellationToken ct) =>
        {
            var name = data.Name?.Trim() ?? ""; var email = data.Email?.Trim() ?? ""; var businessName = data.BusinessName?.Trim() ?? "";
            if (!string.IsNullOrWhiteSpace(data.Website)) return Results.Accepted(value: new { ok = true });
            if (name.Length is < 1 or > 120 || businessName.Length is < 1 or > 120 || name.Any(char.IsControl) || businessName.Any(char.IsControl) || !WalkthroughEmails.ValidContactEmail(email) || !data.Consent || !Guid.TryParse(data.SubmissionId, out var submissionId)) throw new ApiError(400, "Please add your name, business, a valid work email, and tick the consent box.");
            var notes = data.Notes?.Trim();
            var phone = data.Phone?.Trim();
            if (data.NfcCardQuantity is < 1 or > 100000 || notes?.Length > 1000 || phone?.Length > 40)
                throw new ApiError(400, "Please check the card quantity and contact details.");
            store.UseBusiness(CosmosStore.PlatformPartition); var id = "demo-request-" + submissionId;
            if (await store.Read(id, ct) is not null) return Results.Accepted(value: new { ok = true });
            // Fail closed on storage errors for this public email endpoint: limits survive replica restarts.
            var recipientKey = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(email.ToLowerInvariant())));
            if (!await store.Allow("demo-request-" + Address(ctx), 5, ct) ||
                !await store.Allow("demo-recipient-" + recipientKey, 2, ct) ||
                !await store.Allow("demo-request-global", 60, ct))
                throw new ApiError(429, "Please wait before trying again.");
            var doc = store.Document("demo-request", id); doc["name"] = name; doc["email"] = email.ToLowerInvariant(); doc["businessName"] = businessName; doc["interest"] = data.Interest is "workspace" or "managed-calling" or "custom" ? data.Interest : "demo"; doc["consentVersion"] = "demo-contact-v1"; doc["consentAt"] = doc["createdAt"]!.DeepClone(); doc["ttl"] = 7776000;
            if (data.NfcCardQuantity is int quantity) doc["nfcCardQuantity"] = quantity;
            if (!string.IsNullOrEmpty(notes)) doc["notes"] = notes;
            if (!string.IsNullOrEmpty(phone)) doc["phone"] = phone;
            var source = data.Source?.Trim();
            if (!string.IsNullOrEmpty(source)) doc["source"] = source.Length > 300 ? source[..300] : source;
            string? setupUrl = null;
            if (SelfSetup.Available(settings))
            {
                var (setupToken, setupTokenId) = OnboardingRules.NewToken();
                doc["setupTokenId"] = setupTokenId; setupUrl = SelfSetup.Link(settings.PublicOrigin, submissionId, setupToken);
            }
            var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(doc);
            foreach (var mail in WalkthroughEmails.Create(store, settings, id, name, email, businessName, phone, notes, setupUrl)) batch.CreateItem(mail);
            using var saved = await batch.ExecuteAsync(ct);
            if (saved.Any(r => r.StatusCode == HttpStatusCode.Conflict)) return Results.Accepted(value: new { ok = true });
            CosmosStore.Check(saved);
            return Results.Accepted(value: new { ok = true });
        });
        app.MapGet("/api/public/cards/{code}", async (string code, CosmosStore store, CancellationToken ct) =>
        {
            if (!ValidCode(code)) throw new ApiError(404, "Not found.");
            var card = await store.Card(code, ct);
            if (card?.Value<bool>("active") != true) throw new ApiError(404, "Not found.");
            var businessId = card.Value<string>("businessId")!; store.UseBusiness(businessId);
            var business = await store.Business(businessId, ct);
            if (business?.Value<string>("deletedAt") is not null) throw new ApiError(404, "Not found.");
            return Results.Ok(PublicCard(settings, card, business));
        });
        app.MapGet("/api/public/businesses/{businessId}/patient-form", async (string businessId, CosmosStore store, CancellationToken ct) =>
        {
            if (!Regex.IsMatch(businessId, @"\A[A-Za-z0-9_-]{1,80}\z")) throw new ApiError(404, "Not found.");
            var business = await store.Business(businessId, ct);
            if (business is null || BusinessRules.IsArchived(business) || business.Value<string>("deletedAt") is not null)
                throw new ApiError(404, "Not found.");

            var code = business.Value<string>("patientCardCode");
            var card = code is not null && ValidCode(code) ? await store.Card(code, ct, expectedBusinessId: businessId) : null;
            if (card?.Value<bool>("active") != true) throw new ApiError(404, "Not found.");
            return Results.Ok(new { code, form = PublicCard(settings, card, business) });
        });
        app.MapPost("/api/referrals", async (Submission data, HttpContext context, CosmosStore store, CancellationToken ct) =>
        {
            data.Validate();
            if (string.IsNullOrEmpty(data.Code)) throw new ApiError(400, "This referral link is unavailable.");
            var code = data.Code;
            var id = "ref-" + Guid.Parse(data.SubmissionId);
            var card = await store.Card(code, ct);
            // A retry can arrive after the office, card or workspace is paused. Confirm the existing receipt
            // against the original card; the directory lookup here cannot authorize a new submission.
            var directoryCard = card ?? await store.Read(store.Cards, code, new PartitionKey(code), ct);
            if (directoryCard?.Value<string>("businessId") is not { Length: > 0 } businessId)
                throw new ApiError(400, "This referral link is unavailable.");
            store.UseBusiness(businessId);
            var prior = await store.Read(id, ct);
            if (prior is not null)
            {
                if (MatchesReferralRetry(prior, code)) return Results.Json(new { ok = true, idempotent = true }, statusCode: 200);
                throw new ApiError(409, "This request reference has already been used.");
            }
            if (card?.Value<bool>("active") != true) throw new ApiError(400, "This referral link is unavailable.");
            var business = await store.Business(store.BusinessId, ct);
            if (!BusinessRules.AcceptsReferrals(settings, business)) throw new ApiError(503, "Online requests are not open yet.");
            if (!await context.RequestServices.GetRequiredService<PublicRateLimiter>().Allow(store, "submit-" + Address(context) + "-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(code ?? ""))), 30, ct))
            {
                var retrySeconds = 3600 - DateTimeOffset.UtcNow.ToUnixTimeSeconds() % 3600;
                context.Response.Headers.RetryAfter = retrySeconds.ToString(System.Globalization.CultureInfo.InvariantCulture);
                return Results.Json(new { error = "We received several requests from this connection. Please wait a few minutes and try again, or call the office directly.", retryAfterSeconds = retrySeconds }, statusCode: 429);
            }
            var record = store.Document("referral", id);
            record["firstName"] = data.FirstName.Trim(); record["lastName"] = data.LastName.Trim(); record["name"] = data.FirstName.Trim() + " " + data.LastName.Trim(); record["email"] = data.Email.Trim(); record["phone"] = data.Phone.Trim(); record["notes"] = data.Notes.Trim();
            record["cardId"] = card.Value<string>("id"); record["businessId"] = store.BusinessId;
            record["doctorCode"] = data.Code; record["doctorName"] = card.Value<string>("resolvedOfficeName") ?? card.Value<string>("officeName") ?? "";
            record["officeId"] = card.Value<string>("officeId") ?? "default"; record["partnerId"] = card.Value<string>("partnerId") ?? "direct";
            record["partnerName"] = card.Value<string>("resolvedPartnerName") ?? card.Value<string>("partnerName") ?? card.Value<string>("officeName") ?? "";
            if (!string.IsNullOrWhiteSpace(data.ServiceType)) record["serviceType"] = data.ServiceType.Trim();
            if (!string.IsNullOrWhiteSpace(data.PostalCode)) record["postalCode"] = data.PostalCode.Trim();
            record["status"] = "New"; record["updatedAt"] = record["createdAt"]!.DeepClone();
            record["consentVersion"] = "contact-v1"; record["consentAt"] = record["createdAt"]!.DeepClone();
            var history = store.Document("status-history", "history-" + Guid.Parse(data.SubmissionId)); history["referralId"] = id; history["status"] = "New"; history["actor"] = "system"; history["changedAt"] = record["createdAt"]!.DeepClone();
            history["partnerId"] = record["partnerId"]!.DeepClone(); history["officeId"] = record["officeId"]!.DeepClone(); history["cardId"] = record["cardId"]!.DeepClone();
            var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(record).CreateItem(history);
            var officeRoute = new JObject { ["type"] = "office", ["alertEmail"] = card.Value<string>("resolvedOfficeAlertEmail") };
            if (BusinessRules.ReferralAlertRecipient(settings, business, officeRoute).Length > 0)
                batch.CreateItem(AlertWorker.NewAlert(store, "alert-" + Guid.Parse(data.SubmissionId), record));
            using var response = await batch.ExecuteAsync(ct);
            if (response.IsSuccessStatusCode) return Results.Json(new { ok = true, idempotent = false }, statusCode: 201);
            if (response.StatusCode == HttpStatusCode.Conflict && await store.Read(id, ct) is { } existing && MatchesReferralRetry(existing, code)) return Results.Json(new { ok = true, idempotent = true }, statusCode: 200);
            CosmosStore.Check(response); throw new ApiError(503, "Service unavailable. Please try again.");
        });
        app.MapPost("/api/link-opens", async (LinkOpen data, HttpContext context, CosmosStore store, CancellationToken ct) =>
        {
            if (!ValidCode(data.Code) || !Guid.TryParse(data.EventId, out var eventId)) throw new ApiError(400, "Please check the request.");
            var card = await store.Card(data.Code, ct);
            if (card?.Value<bool>("active") != true) throw new ApiError(404, "Not found.");
            store.UseBusiness(card.Value<string>("businessId")!);
            var business = await store.Business(store.BusinessId, ct);
            if (business?.Value<string>("deletedAt") is not null) throw new ApiError(404, "Not found.");
            var id = "open-" + eventId;
            if (await store.Read(id, ct) is not null) return Results.Ok(new { ok = true });
            if (!await context.RequestServices.GetRequiredService<PublicRateLimiter>().Allow(store, "opens-" + Address(context), 300, ct)) throw new ApiError(429, "Please wait before trying again.");
            var doc = store.Document("link-open", id); doc["doctorCode"] = data.Code; doc["doctorName"] = card.Value<string>("resolvedPartnerName") ?? card.Value<string>("partnerName") ?? card.Value<string>("officeName"); doc["partnerId"] = card.Value<string>("partnerId"); doc["partnerName"] = card.Value<string>("resolvedPartnerName") ?? card.Value<string>("partnerName") ?? card.Value<string>("officeName"); doc["officeId"] = card.Value<string>("officeId");
            try { await store.Create(doc, ct); } catch (CosmosException e) when (e.StatusCode == HttpStatusCode.Conflict) { }
            return Results.Json(new { ok = true }, statusCode: 201);
        });
        app.MapMethods("/api/signup", ["GET", "POST"], () =>
            Results.Json(new { error = "A BridgeWay setup link is required." }, statusCode: 410));

        app.MapPost("/api/invitations/accept", InvitationLinks.Accept);

        var staff = app.MapGroup("/api/staff");
        staff.AddEndpointFilter(async (context, next) =>
        {
            var http = context.HttpContext;
            var businessContext = http.RequestServices.GetRequiredService<BusinessContext>();
            var store = http.RequestServices.GetRequiredService<CosmosStore>();
            {
                if (http.User.Identity?.IsAuthenticated != true) throw new ApiError(401, "Please sign in.");
                var oid = http.User.FindFirstValue("oid"); var tid = http.User.FindFirstValue("tid");
                if (string.IsNullOrWhiteSpace(oid) || string.IsNullOrWhiteSpace(tid) || !settings.AcceptsStaffTenant(tid)) throw new ApiError(403, "Access denied.");
                var memberships = await store.Memberships(oid, tid, http.RequestAborted);
                var requested = RequestedBusiness(http);
                var selected = TenantAuthorization.SelectActiveMembership(memberships, requested);
                if (selected is null && requested is null && memberships.Count == 1) selected = memberships[0];
                if (selected is null && memberships.Count > 1 && !IsSession(http)) throw new ApiError(409, "Choose a workspace before continuing.");
                if (selected is null && !IsSession(http)) throw new ApiError(403, "No active membership was found for this workspace.");
                var selectedBusinessId = selected?.Value<string>("businessId");
                if (selected is not null && (string.IsNullOrWhiteSpace(selectedBusinessId) || !TenantAuthorization.IsActiveMembershipFor(selected, selectedBusinessId, tid, oid) || (requested is not null && selectedBusinessId != requested))) selected = null;
                if (selected is not null)
                {
                    businessContext.BusinessId = selected.Value<string>("businessId"); businessContext.Role = selected.Value<string>("role") ?? "Staff";
                    store.UseBusiness(businessContext.BusinessId!);
                }
                businessContext.Actor = oid; http.Items["actor"] = oid; http.Items["memberships"] = memberships;
            }
            if (!IsSession(http) && businessContext.BusinessId is null)
                throw new ApiError(403, "No active membership was found for this workspace.");
            if (!IsSession(http) && businessContext.BusinessId is { } businessId)
            {
                var profile = await store.Business(store.BusinessId, http.RequestAborted);
                if (BusinessRules.IsArchived(profile)) throw new ApiError(403, "This workspace is archived.");
                if (!BusinessRules.BillingModeMatches(settings, profile)) throw new ApiError(403, "This workspace belongs to a different Stripe environment. Ask BridgeWay for a new setup invitation.");
                if (businessId.StartsWith("signup-", StringComparison.Ordinal) && !http.Request.Path.StartsWithSegments("/api/staff/billing") &&
                    (profile is null || BusinessRules.SignupPending(profile)))
                    throw new ApiError(403, "Complete the subscription to open this workspace.");
                // Admin-led onboarding: nobody (including invited staff) opens the workspace until Stripe confirms payment.
                if (OnboardingRules.IsPending(profile))
                    throw new ApiError(403, "Setup is pending. The workspace opens after payment is confirmed.");
            }
            return await next(context);
        });
        staff.MapGet("/session", async (HttpContext ctx, CosmosStore store, BusinessContext scope, CancellationToken ct) =>
        {
            var rows = ctx.Items["memberships"] as List<JObject> ?? [];
            var businesses = await Task.WhenAll(rows.Select(async row =>
            {
                var businessId = row.Value<string>("businessId")!;
                var profile = await store.Business(businessId, ct);
                if (BusinessRules.IsArchived(profile) || !BusinessRules.BillingModeMatches(settings, profile)) return null;
                return new
                {
                    businessId,
                    name = profile?.Value<string>("name") ?? row.Value<string>("businessName") ?? businessId,
                    role = row.Value<string>("role") ?? "Staff",
                    signupPending = BusinessRules.SignupPending(profile)
                };
            }));
            var selected = businesses.FirstOrDefault(b => b?.businessId == scope.BusinessId);
            return Results.Ok(new { ok = true, testMode = settings.AllowStripeTestMode && StripeBillingService.IsTestKey(settings.StripeSecretKey), account = AccountIdentity.From(ctx.User), platformAdmin = settings.IsPlatformAdmin(ctx.User),
                businessId = selected?.businessId, role = selected?.role, businesses = businesses.Where(b => b is not null) });
        });
        staff.MapGet("/business/profile", async (CosmosStore store, CancellationToken ct) =>
        {
            var business = await store.Business(store.BusinessId, ct) ?? throw new ApiError(404, "Business not found.");
            return Results.Ok(new { referralFormUrl = business.Value<string>("patientCardCode") is { Length: > 0 } ? settings.PublicOrigin + "/p/" + store.BusinessId : null, industry = business.Value<string>("industry"), specialty = business.Value<string>("specialty"), name = business.Value<string>("name"), officeName = business.Value<string>("officeName"), welcomeText = business.Value<string>("welcomeText") ?? "Share a few details and our team will be in touch.", phone = business.Value<string>("phone") ?? "", logoUrl = business.Value<string>("logoUrl") ?? "", acceptReferrals = business.Value<bool?>("acceptReferrals") ?? false, accepting = BusinessRules.AcceptsReferrals(settings, business), suspended = business.Value<bool?>("suspended") ?? false, alertEmail = business.Value<string>("alertEmail") ?? "", billingStatus = business.Value<string>("billingStatus") ?? business.Value<string>("subscriptionStatus") ?? "not_configured", monthlyPriceUsd = business.Value<int?>("monthlyPriceUsd") ?? settings.MonthlyPriceUsd, etag = business.Value<string>("_etag") });
        });
        staff.MapPatch("/business/profile", async (BusinessProfileUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            var name = data.Name?.Trim() ?? ""; var welcome = data.WelcomeText?.Trim() ?? ""; var phone = data.Phone?.Trim() ?? ""; var logo = data.LogoUrl?.Trim() ?? ""; var alertEmail = data.AlertEmail?.Trim().ToLowerInvariant() ?? "";
            if (name.Length is < 2 or > 120 || welcome.Length > 500 || phone.Length > 40 || !ValidLogo(logo) || (alertEmail.Length > 0 && !ValidEmail(alertEmail)) || string.IsNullOrWhiteSpace(data.Etag)) throw new ApiError(400, "Please check the business settings.");
            var business = await store.Business(store.BusinessId, ct) ?? throw new ApiError(404, "Business not found.");
            business["name"] = name; business["officeName"] = name; business["welcomeText"] = welcome; business["phone"] = phone; business["logoUrl"] = logo; business["acceptReferrals"] = data.AcceptReferrals; business["alertEmail"] = alertEmail;
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey).ReplaceItem("business", business, new Microsoft.Azure.Cosmos.TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag }).CreateItem(store.Audit(Actor(ctx), "update-business-profile", store.BusinessId)).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Ok(new { ok = true });
        });
        staff.MapGet("/offices", async (HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            var isAdmin = ctx.RequestServices.GetRequiredService<BusinessContext>().Role == "Admin";
            return Results.Ok(new { offices = (await store.Query("office", ct: ct)).Select(x => new
            {
                id = x.Value<string>("id"), name = x.Value<string>("name"), active = x.Value<bool>("active"),
                logoUrl = x.Value<string>("logoUrl") ?? "", etag = x.Value<string>("_etag"),
                alertEmail = isAdmin ? x.Value<string>("alertEmail") ?? "" : null
            }) });
        });
        staff.MapPatch("/offices/{id}/alert-email", async (string id, OfficeAlertUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            var email = data.AlertEmail?.Trim() ?? "";
            if ((email.Length > 0 && !ValidEmail(email)) || string.IsNullOrWhiteSpace(data.Etag))
                throw new ApiError(400, "Enter a valid alert email or leave it blank to use the workspace email.");
            var office = await store.Read(id, ct);
            if (office?.Value<string>("type") != "office") throw new ApiError(404, "Office not found.");
            office["alertEmail"] = email;
            using var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem(id, office, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag })
                .CreateItem(store.Audit(Actor(ctx), "update-office-alert-email", id)).ExecuteAsync(ct);
            CosmosStore.Check(result);
            return Results.Ok(new { ok = true });
        });
        staff.MapPatch("/offices/{id}", async (string id, OfficeLogoUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (!settings.IsPlatformAdmin(ctx.User)) throw new ApiError(403, "Platform administrator access is required.");
            var logo = data.LogoUrl?.Trim() ?? "";
            if (logo.Length > 500 || !ValidLogo(logo) || string.IsNullOrWhiteSpace(data.Etag))
                throw new ApiError(400, "Enter a valid HTTPS or site-relative logo URL.");
            var office = await store.Read(id, ct);
            if (office?.Value<string>("type") != "office") throw new ApiError(404, "Office not found.");
            office["logoUrl"] = logo;
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem(id, office, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag })
                .CreateItem(store.Audit(Actor(ctx), "update-office-logo", id)).ExecuteAsync(ct);
            CosmosStore.Check(batch);
            return Results.Ok(new { ok = true });
        });
        staff.MapPost("/offices", async (OfficeCreate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (!settings.IsPlatformAdmin(ctx.User)) throw new ApiError(403, "Platform administrator access is required.");
            return await CreateOffice(store, data, Actor(ctx), ct);
        });
        staff.MapGet("/members", async (CosmosStore store, CancellationToken ct) => Results.Ok(new { members = (await store.Query("membership", ct: ct)).Where(m => m.Value<bool>("active")).Select(m => new { id = m.Value<string>("oid"), name = m.Value<string>("name") ?? m.Value<string>("email") ?? "Staff member", email = m.Value<string>("email"), role = m.Value<string>("role"), etag = m.Value<string>("_etag") }) }));
        staff.MapPatch("/members/{oid}", async (string oid, MemberStatusUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(oid) || oid.Length > 80 || string.IsNullOrWhiteSpace(data.Etag)) throw new ApiError(400, "Please check the member update.");
            if (ctx.RequestServices.GetRequiredService<BusinessContext>().Role != "Admin") throw new ApiError(403, "Administrator access is required.");
            if (data.Active) throw new ApiError(400, "Members can only be deactivated here.");
            if (string.Equals(oid, ctx.User.FindFirstValue("oid"), StringComparison.OrdinalIgnoreCase)) throw new ApiError(409, "Ask another administrator to revoke your access.");
            // Members may sign in from any tenant, so find this business's active membership by object ID and use its stored tenant.
            var member = (await store.Query("membership", ct: ct)).FirstOrDefault(m => string.Equals(m.Value<string>("oid"), oid, StringComparison.OrdinalIgnoreCase) && m.Value<bool?>("active") == true);
            if (member?.Value<string>("type") != "membership" || string.IsNullOrWhiteSpace(member.Value<string>("tenantId")) || member.Value<string>("oid") != oid || member.Value<bool?>("active") != true) throw new ApiError(404, "Active member not found.");
            if (member.Value<string>("role") != "Staff") throw new ApiError(403, "Only Platform Admin can remove elevated access.");
            var memberId = member.Value<string>("id") ?? throw new ApiError(404, "Active member not found.");
            if (!string.Equals(member.Value<string>("_etag"), data.Etag, StringComparison.Ordinal)) throw new ApiError(409, "This member changed. Refresh and try again.");
            await store.UpdateMember(member, data.Etag, null, true, Actor(ctx), ct);
            return Results.Ok(new { ok = true });
        });
        staff.MapGet("/invitations", async (HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (ctx.RequestServices.GetRequiredService<BusinessContext>().Role != "Admin") throw new ApiError(403, "Administrator access is required.");
            return Results.Ok(new { invitations = (await store.Query("membership-invite", ct: ct)).Select(i => new { id = i.Value<string>("id"), email = i.Value<string>("email"), role = i.Value<string>("role"), state = i.Value<string>("state"), expiresAt = i.Value<string>("expiresAt"), etag = i.Value<string>("_etag") }) });
        });
        staff.MapPost("/invitations", async (InvitationCreate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            var email = data.Email?.Trim().ToLowerInvariant() ?? "";
            if (!ValidEmail(email) || data.Role != "Staff") throw new ApiError(400, "Enter a valid email for an office staff invitation.");
            var (invite, url) = InvitationLinks.Create(store, settings, email, "Staff", Actor(ctx), 7);
            await store.Create(invite, ct);
            return Results.Json(new { invitationId = invite.Value<string>("id"), email, role = data.Role, expiresAt = invite.Value<string>("expiresAt"), inviteUrl = url }, statusCode: 201);
        });
        staff.MapDelete("/invitations/{id}", async (string id, [FromBody] InvitationCancel data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (!Regex.IsMatch(id, @"\Ainvite-[A-Za-z0-9]{16,64}\z") || string.IsNullOrWhiteSpace(data.Etag)) throw new ApiError(400, "Please check the invitation cancellation.");
            if (ctx.RequestServices.GetRequiredService<BusinessContext>().Role != "Admin") throw new ApiError(403, "Administrator access is required.");
            var invite = await store.Read(store.Operations, id, store.BusinessKey, ct);
            if (invite?.Value<string>("type") != "membership-invite" || invite.Value<string>("businessId") != store.BusinessId || invite.Value<string>("state") != "Pending") throw new ApiError(404, "Pending invitation not found.");
            if (!string.Equals(invite.Value<string>("_etag"), data.Etag, StringComparison.Ordinal)) throw new ApiError(409, "This invitation changed. Refresh and try again.");
            invite["state"] = "Canceled"; invite["canceledAt"] = DateTimeOffset.UtcNow.ToString("O"); invite["canceledBy"] = Actor(ctx);
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey).ReplaceItem(id, invite, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag }).CreateItem(store.Audit(Actor(ctx), "cancel-invitation", id)).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Ok(new { ok = true });
        });
        staff.MapGet("/partners", async (CosmosStore store, CancellationToken ct) => Results.Ok(new { partners = (await store.Partners(ct)).Select(p => new { id = p.Value<string>("id"), name = p.Value<string>("name"), active = p.Value<bool>("active"), etag = p.Value<string>("_etag") }) }));
        staff.MapPost("/partners", async (PartnerCreate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            // Workspace admins can add their own referring partners; card and office provisioning stay with BridgeWay.
            if (!settings.IsPlatformAdmin(ctx.User)) RequireAdmin(ctx);
            var name = data.Name?.Trim() ?? ""; if (name.Length is < 2 or > 120) throw new ApiError(400, "Enter a partner name, up to 120 characters.");
            var id = "partner-" + Guid.NewGuid().ToString("N"); var partner = store.Document("partner", id); partner["name"] = name; partner["active"] = true;
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(store.Audit(Actor(ctx), "create-partner", id)).CreateItem(partner).ExecuteAsync(ct); CosmosStore.Check(batch);
            return Results.Json(new { id, name, active = true }, statusCode: 201);
        });
        staff.MapGet("/cards/{code}/preview", async (string code, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            var businessId = store.BusinessId;
            var card = ValidCode(code) ? await store.Card(code, ct, expectedBusinessId: businessId) : null;
            if (card?.Value<bool>("active") != true)
                throw new ApiError(404, "Active card not found.");
            ctx.Response.Headers.CacheControl = "no-store";
            return Results.Ok(PublicCard(settings, card, await store.Business(businessId, ct)));
        });
        staff.MapGet("/cards", async (CosmosStore store, CancellationToken ct) => Results.Ok(new { cards = (await store.BusinessCards(ct: ct)).Select(c => new { id = c.Value<string>("id"), partnerId = c.Value<string>("partnerId"), partnerName = c.Value<string>("partnerName") ?? c.Value<string>("officeName"), officeId = c.Value<string>("officeId"), officeName = c.Value<string>("officeName"), active = c.Value<bool>("active"), etag = c.Value<string>("_etag"), url = settings.PublicOrigin + "/r/" + c.Value<string>("id") }) }));
        staff.MapPost("/test-referrals", async (TestReferralCreate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            if (!ValidCode(data.CardCode) || !Guid.TryParse(data.SubmissionId, out var submissionId)) throw new ApiError(400, "Please choose a valid card and test submission ID.");
            var id = TestReferralRules.Id(submissionId);
            if (TestReferralRules.IsRepeat(await store.Read(id, ct))) return Results.Ok(new { ok = true, idempotent = true, referralId = id });
            var card = await store.Card(data.CardCode, ct, requireActiveAssociations: true);
            if (!TestReferralRules.IsCardForWorkspace(card, store.BusinessId)) throw new ApiError(400, "Choose an active card in this workspace.");
            if (!await store.Allow("activation-test-" + Actor(ctx), 10, ct)) throw new ApiError(429, "Please wait before running another test referral.");
            var (referral, history) = TestReferralRules.Create(store, card!, Actor(ctx), submissionId);
            using var response = await store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(referral).CreateItem(history).CreateItem(store.Audit(Actor(ctx), "create-test-referral", id)).ExecuteAsync(ct);
            if (response.IsSuccessStatusCode) return Results.Json(new { ok = true, idempotent = false, referralId = id }, statusCode: 201);
            if (response.StatusCode == HttpStatusCode.Conflict && TestReferralRules.IsRepeat(await store.Read(id, ct))) return Results.Ok(new { ok = true, idempotent = true, referralId = id });
            CosmosStore.Check(response); throw new ApiError(503, "Service unavailable. Please try again.");
        });
        staff.MapGet("/test-referrals", async (HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            var rows = await store.TestReferrals(ct);
            return Results.Ok(new { limited = rows.Count > 200, referrals = rows.Take(200).Select(row => new { id = row.Value<string>("id"), name = row.Value<string>("name"), partnerId = row.Value<string>("partnerId"), partnerName = row.Value<string>("partnerName"), officeId = row.Value<string>("officeId"), cardId = row.Value<string>("cardId"), status = row.Value<string>("status"), createdAt = row.Value<string>("createdAt"), isTest = true }) });
        });
        staff.MapGet("/referrals", async (HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            var args = ctx.Request.Query;
            bool unresolved = args["unresolved"] == "true", attention = args["attention"] == "true";
            var now = DateTimeOffset.UtcNow;
            var owner = args["owner"].ToString();
            if (owner == "mine") owner = Actor(ctx);
            var query = ReferralSearch.Build(store.BusinessId, args["q"], args["status"], args["partner"], args["from"], args["to"], unresolved, attention, now, owner, args["due"], args["office"]);
            var cursor = args["cursor"].FirstOrDefault();
            if (cursor?.Length > 16000) throw new ApiError(400, "The page token is invalid. Restart your search.");
            await store.AuditRead(Actor(ctx), "list-referrals", ct);
            using var iterator = store.Operations.GetItemQueryIterator<JObject>(query, cursor, new QueryRequestOptions { PartitionKey = store.BusinessKey, MaxItemCount = 100 });
            FeedResponse<JObject> page;
            try { page = await iterator.ReadNextAsync(ct); }
            catch (CosmosException e) when (e.StatusCode == HttpStatusCode.BadRequest) { throw new ApiError(400, "This search page expired. Restart your search."); }
            // Totals describe every matching referral, not just the loaded page. Only the first page pays for them.
            object? totals = null;
            if (cursor is null)
            {
                var byStatus = await ReadAll<JObject>(store, ReferralSearch.BuildStatusCounts(store.BusinessId, args["q"], args["partner"], args["from"], args["to"], unresolved, attention, now, owner, args["due"], args["office"]), ct);
                var needsAttention = (await ReadAll<long>(store, ReferralSearch.BuildAttentionCount(store.BusinessId, now), ct)).Sum();
                totals = new { byStatus = byStatus.ToDictionary(row => row.Value<string>("status") ?? "", row => row.Value<long>("total")), needsAttention };
            }
            return Json(new { referrals = page.Select(PatientView), limited = page.ContinuationToken is not null, nextCursor = page.ContinuationToken, totals });
        });
        staff.MapPatch("/referrals/{id}/follow-up", async (string id, FollowUpUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            var action = data.NextAction?.Trim() ?? "";
            if (!id.StartsWith("ref-", StringComparison.Ordinal) || action.Length > 240 || string.IsNullOrWhiteSpace(data.Etag)) throw new ApiError(400, "Please check the follow-up details.");
            var due = FollowUpRules.ValidateDueAt(data.NextActionAt);
            if (due is not null && action.Length == 0) throw new ApiError(400, "Describe the next action before setting a deadline.");
            var referral = await store.Read(id, ct);
            if (referral?.Value<string>("type") != "referral") throw new ApiError(404, "Not found.");
            if (referral.Value<bool?>("isTest") == true) throw new ApiError(404, "Not found.");
            if (FollowUpRules.Terminal(referral.Value<string>("status")) && due is not null) throw new ApiError(400, "Reopen the referral before scheduling follow-up.");
            referral["nextAction"] = action; referral["nextActionAt"] = due; referral["updatedAt"] = DateTimeOffset.UtcNow.ToString("O");
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem(id, referral, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag })
                .CreateItem(store.Audit(Actor(ctx), "update-follow-up", id)).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Ok(new { ok = true });
        });
        staff.MapPatch("/referrals/{id}", async (string id, StatusUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (!id.StartsWith("ref-") || !Submission.SettableStatuses.Contains(data.Status) || string.IsNullOrEmpty(data.Etag)) throw new ApiError(400, "Please check the update.");
            var doc = await store.Read(id, ct);
            if (doc?.Value<string>("type") != "referral") throw new ApiError(404, "Not found.");
            if (!Submission.SettableStatuses.Contains(data.Status)) throw new ApiError(400, "Choose a valid referral status.");
            if (data.NextActionAt is not null)
            {
                var description = data.NextAction?.Trim() ?? "";
                var due = FollowUpRules.ValidateDueAt(data.NextActionAt);
                if (description.Length > 240 || (due is not null && description.Length == 0))
                    throw new ApiError(400, "Please check the follow-up details.");
                if (due is not null && FollowUpRules.Terminal(data.Status))
                    throw new ApiError(400, "Reopen the referral before scheduling follow-up.");
                doc["nextAction"] = description;
                doc["nextActionAt"] = due;
            }
            var closeReason = data.CloseReason?.Trim() ?? "";
            if (closeReason.Length > 500 || closeReason.Any(c => char.IsControl(c) && c is not ('\n' or '\r' or '\t')) || (data.Status == "Closed" && closeReason.Length == 0)) throw new ApiError(400, "Add a reason for closing this referral.");
            var wasTerminal = FollowUpRules.Terminal(doc.Value<string>("status"));
            doc["status"] = data.Status; if (FollowUpRules.Terminal(data.Status)) doc["nextActionAt"] = null; doc["updatedAt"] = DateTimeOffset.UtcNow.ToString("O");
            // resolvedAt marks the latest move into a terminal stage, so edits to a resolved referral do not reset it.
            if (!FollowUpRules.Terminal(data.Status)) doc.Remove("resolvedAt");
            else if (!wasTerminal || doc["resolvedAt"] is null) doc["resolvedAt"] = doc["updatedAt"]!.DeepClone();
            if (data.Status == "Closed") doc["closeReason"] = closeReason; else doc.Remove("closeReason");
            var history = store.Document("status-history", "history-" + Guid.NewGuid()); history["referralId"] = id; history["status"] = data.Status; history["actor"] = Actor(ctx); history["changedAt"] = doc["updatedAt"]!.DeepClone(); history["partnerId"] = doc["partnerId"]?.DeepClone() ?? doc["doctorCode"]?.DeepClone(); history["officeId"] = doc["officeId"]?.DeepClone(); history["cardId"] = doc["cardId"]?.DeepClone(); if (closeReason.Length > 0 && data.Status == "Closed") history["reason"] = closeReason;
            if (doc.Value<bool?>("isTest") == true) throw new ApiError(404, "Not found.");
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey).ReplaceItem(id, doc, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag }).CreateItem(store.Audit(Actor(ctx), "status:" + data.Status, id)).CreateItem(history).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Ok(new { ok = true });
        });
        staff.MapGet("/referrals/{id}/history", async (string id, CosmosStore store, CancellationToken ct) =>
        {
            if (!id.StartsWith("ref-", StringComparison.Ordinal)) throw new ApiError(404, "Not found.");
            var referral = await store.Read(id, ct); if (referral?.Value<string>("type") != "referral" || referral.Value<bool?>("isTest") == true) throw new ApiError(404, "Not found.");
            var history = (await store.ReferralHistory(id, ct)).Select(x => new
            {
                kind = x.Value<string>("type") == "audit" ? "assignment" : "status",
                status = x.Value<string>("status"),
                ownerName = x.Value<string>("ownerName"),
                reason = x.Value<string>("reason"),
                unassigned = x.Value<string>("action") == "assignment:unassigned",
                actor = x.Value<string>("actor"),
                changedAt = x.Value<string>("changedAt") ?? x.Value<string>("createdAt")
            }).OrderBy(x => x.changedAt, StringComparer.Ordinal);
            return Results.Ok(new { history });
        });
        staff.MapGet("/referrals/{id}/activity", async (string id, CosmosStore store, CancellationToken ct) =>
        {
            if (!id.StartsWith("ref-", StringComparison.Ordinal)) throw new ApiError(404, "Not found.");
            var referral = await store.Read(id, ct); if (referral?.Value<string>("type") != "referral" || referral.Value<bool?>("isTest") == true) throw new ApiError(404, "Not found.");
            var activity = (await store.ReferralActivity(id, ct)).Select(x => new
            {
                id = x.Value<string>("id"), kind = x.Value<string>("kind"), outcome = x.Value<string>("outcome"), body = x.Value<string>("body"),
                actor = x.Value<string>("actor"), occurredAt = x.Value<string>("occurredAt"), createdAt = x.Value<string>("createdAt")
            }).OrderBy(x => x.occurredAt, StringComparer.Ordinal);
            return Results.Ok(new { activity });
        });
        staff.MapPost("/referrals/{id}/activity", async (string id, ActivityCreate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            var kind = data.Kind?.Trim().ToLowerInvariant() ?? ""; var outcome = data.Outcome?.Trim().ToLowerInvariant() ?? ""; var body = data.Body?.Trim() ?? "";
            if (!id.StartsWith("ref-", StringComparison.Ordinal) || !Guid.TryParse(data.ClientId, out var clientId) || string.IsNullOrWhiteSpace(data.Etag)
                || kind is not ("call" or "text" or "email" or "note") || body.Length > 2000
                || (kind == "note" ? outcome.Length > 0 || body.Length == 0 : outcome is not ("reached" or "no_answer" or "voicemail")))
                throw new ApiError(400, "Please check the contact details.");
            var now = DateTimeOffset.UtcNow;
            var occurred = now;
            if (!string.IsNullOrWhiteSpace(data.OccurredAt))
            {
                if (!DateTimeOffset.TryParse(data.OccurredAt, System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.AssumeUniversal, out occurred) || occurred > now.AddMinutes(5) || occurred < now.AddDays(-90))
                    throw new ApiError(400, "Choose when the contact happened, within the last 90 days.");
                occurred = occurred.ToUniversalTime();
            }
            var activityId = "activity-" + clientId;
            // A retried request with the same client id returns the entry it already created.
            if (await store.Read(activityId, ct) is { } existing && existing.Value<string>("referralId") == id) return Results.Ok(new { ok = true, duplicate = true });
            var referral = await store.Read(id, ct); if (referral?.Value<string>("type") != "referral" || referral.Value<bool?>("isTest") == true) throw new ApiError(404, "Not found.");
            var actor = Actor(ctx);
            var entry = store.Document("referral-activity", activityId); entry["referralId"] = id; entry["kind"] = kind; entry["outcome"] = outcome.Length > 0 ? outcome : null; entry["body"] = body; entry["actor"] = actor; entry["occurredAt"] = occurred.ToString("O");
            var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(entry);
            var statusChanged = false;
            if (kind != "note")
            {
                var stamp = occurred.ToString("O");
                if (string.CompareOrdinal(stamp, referral.Value<string>("lastOutreachAt") ?? "") >= 0) { referral["lastOutreachAt"] = stamp; referral["lastOutreachKind"] = kind; referral["lastOutreachOutcome"] = outcome; }
                if (outcome == "reached" && string.CompareOrdinal(stamp, referral.Value<string>("lastReachedAt") ?? "") >= 0) referral["lastReachedAt"] = stamp;
                // Contacted means the person was reached; only move forward from New, never back from a later stage.
                if (outcome == "reached" && referral.Value<string>("status") == "New")
                {
                    statusChanged = true;
                    referral["status"] = "Contacted";
                    var history = store.Document("status-history", "history-" + Guid.NewGuid()); history["referralId"] = id; history["status"] = "Contacted"; history["actor"] = actor; history["changedAt"] = now.ToString("O"); history["partnerId"] = referral["partnerId"]?.DeepClone() ?? referral["doctorCode"]?.DeepClone(); history["officeId"] = referral["officeId"]?.DeepClone(); history["cardId"] = referral["cardId"]?.DeepClone();
                    batch = batch.CreateItem(history).CreateItem(store.Audit(actor, "status:Contacted", id));
                }
                referral["updatedAt"] = now.ToString("O");
                batch = batch.ReplaceItem(id, referral, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag });
            }
            using var result = await batch.CreateItem(store.Audit(actor, "activity:" + kind, id)).ExecuteAsync(ct);
            CosmosStore.Check(result); return Results.Ok(new { ok = true, statusChanged });
        });
        staff.MapPatch("/referrals/{id}/assignment", async (string id, AssignmentUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (!id.StartsWith("ref-", StringComparison.Ordinal) || string.IsNullOrWhiteSpace(data.Etag) || (data.OwnerId?.Length ?? 0) > 80 || (data.OwnerName?.Length ?? 0) > 120) throw new ApiError(400, "Please check the assignment.");
            var referral = await store.Read(id, ct); if (referral?.Value<string>("type") != "referral" || referral.Value<bool?>("isTest") == true) throw new ApiError(404, "Not found.");
            if (string.IsNullOrWhiteSpace(data.OwnerId)) { referral.Remove("ownerId"); referral.Remove("ownerName"); }
            else
            {
                var members = await store.Query("membership", ct: ct);
                var owner = members.FirstOrDefault(m => m.Value<string>("oid") == data.OwnerId && m.Value<bool?>("active") == true);
                if (owner is null) throw new ApiError(400, "Choose an active member of this business.");
                referral["ownerId"] = owner.Value<string>("oid"); referral["ownerName"] = owner.Value<string>("email") ?? owner.Value<string>("businessName") ?? "Staff member";
            }
            referral["updatedAt"] = DateTimeOffset.UtcNow.ToString("O");
            var assignmentAudit = store.Audit(Actor(ctx), "assignment:" + (referral.Value<string>("ownerId") ?? "unassigned"), id);
            assignmentAudit["ownerName"] = referral.Value<string>("ownerName");
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey).ReplaceItem(id, referral, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag }).CreateItem(assignmentAudit).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Ok(new { ok = true });
        });
        staff.MapGet("/analytics", async (string? month, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (month is not null) MonthlyReport.ParseMonth(month);
            await store.AuditRead(Actor(ctx), "monthly-referral-counts", ct);
            var forms = store.Query("referral", summaries: true, ct: ct); var cards = store.BusinessCards(ct: ct); var partners = store.Partners(ct); var opens = store.Query("link-open", summaries: true, ct: ct); var histories = store.Query("status-history", summaries: true, ct: ct);
            var receivingOffices = store.Query("office", summaries: true, ct: ct);
            await Task.WhenAll(forms, cards, partners, opens, histories, receivingOffices);
            return Json(MonthlyReport.Build(await forms, (await partners).Concat(await cards).ToList(), await opens, month, histories: await histories, receivingOffices: await receivingOffices));
        });
        staff.MapGet("/alerts", async (CosmosStore store, CancellationToken ct) =>
        {
            var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
            // Show the saved recipient even while delivery is paused, so staff see queued alerts instead of a request to add an email.
            var recipient = BusinessRules.ReferralAlertRecipient(settings, await store.Business(store.BusinessId, ct));
            var alerts = await store.Query("alert", ct: ct);
            var waiting = alerts.Where(a => a.Value<string>("state") is "Pending" or "Retry" or "Sending").ToList();
            var oldest = waiting.Select(a => a.Value<string>("createdAt")).Where(value => !string.IsNullOrWhiteSpace(value)).OrderBy(value => value, StringComparer.Ordinal).FirstOrDefault();
            return Results.Ok(new
            {
                enabled = recipient.Length > 0 && settings.ReferralEmailConfigured, smtpConfigured = settings.ReferralEmailConfigured, recipient,
                waiting = waiting.Count, retrying = waiting.Count(a => a.Value<string>("state") == "Retry"),
                failed = alerts.Count(a => a.Value<string>("state") == "Failed"),
                stalled = alerts.Count(a => a.Value<string>("state") == "Sending" && (a.Value<long?>("readyAt") ?? long.MaxValue) <= now),
                oldestWaitingAt = oldest,
                failures = alerts.Where(a => a.Value<string>("state") == "Failed").OrderBy(a => a.Value<string>("createdAt")).Take(20).Select(a => new { id = a.Value<string>("id"), attempts = a.Value<int>("attempts") })
            });
        });
        staff.MapPost("/referrals/{id}/notify", async (string id, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            if (!id.StartsWith("ref-", StringComparison.Ordinal) || !Guid.TryParse(id[4..], out var referralId)) throw new ApiError(404, "Not found.");
            var referral = await store.Read(id, ct);
            if (referral?.Value<string>("type") != "referral" || referral.Value<bool?>("isTest") == true)
                throw new ApiError(404, "Not found.");
            var office = referral.Value<string>("officeId") is { Length: > 0 } officeId ? await store.Read(officeId, ct) : null;
            if (BusinessRules.ReferralAlertRecipient(settings, await store.Business(store.BusinessId, ct), office).Length == 0)
                throw new ApiError(503, "Configure email alerts first.");
            var alertId = "alert-" + referralId;
            if (await store.Read(alertId, ct) is not null) throw new ApiError(409, "An alert already exists. Check delivery health or retry a failed alert.");
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .CreateItem(AlertWorker.NewAlert(store, alertId, referral)).CreateItem(store.Audit(Actor(ctx), "queue-missing-alert", id)).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Accepted(value: new { ok = true });
        });
        staff.MapPost("/alerts/{id}/retry", async (string id, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (!Regex.IsMatch(id, @"\Aalert-(?:[0-9a-f-]{36}|test-[0-9a-f-]{36})\z") || ctx.RequestServices.GetRequiredService<BusinessContext>().Role != "Admin") throw new ApiError(404, "Not found.");
            var alert = await store.Read(store.Operations, id, store.BusinessKey, ct);
            if (alert?.Value<string>("type") != "alert" || alert.Value<string>("state") != "Failed") throw new ApiError(404, "Failed alert not found.");
            alert["state"] = "Pending"; alert["attempts"] = 0; alert["readyAt"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds(); alert["manualRetryAt"] = DateTimeOffset.UtcNow.ToString("O"); alert["manualRetryBy"] = Actor(ctx);
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey).ReplaceItem(id, alert, new TransactionalBatchItemRequestOptions { IfMatchEtag = alert.Value<string>("_etag") }).CreateItem(store.Audit(Actor(ctx), "retry-alert", id)).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Accepted(value: new { ok = true });
        });
        staff.MapPost("/alerts/test", async (HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            if (BusinessRules.AlertEmail(settings, await store.Business(store.BusinessId, ct)).Length == 0) throw new ApiError(503, "Email alerts are not configured yet.");
            if (!await store.Allow("alert-test-" + Actor(ctx), 10, ct)) throw new ApiError(429, "Please wait before trying again.");
            using var batch = await store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(store.Audit(Actor(ctx), "test-email-alert", "configured-recipient")).CreateItem(AlertWorker.NewAlert(store, "alert-test-" + Guid.NewGuid())).ExecuteAsync(ct);
            CosmosStore.Check(batch); return Results.Accepted(value: new { ok = true });
        });
        staff.MapGet("/billing", async (CosmosStore store, StripeBillingService stripe, CancellationToken ct) =>
        {
            var business = await store.Business(store.BusinessId, ct) ?? throw new ApiError(404, "Business not found.");
            var plan = business.Value<string>("subscriptionPlan") ?? business.Value<string>("selectedPlan") ?? BillingPlans.Workspace;
            var pricing = SubscriptionQuantity.FromBusiness(business);
            var configuredUnitAmountUsd = settings.MonthlyPriceFor(BillingPlans.Normalize(plan));
            return Results.Ok(new
            {
                plan, amountUsd = business.Value<int?>("monthlyPriceUsd") ?? configuredUnitAmountUsd,
                configuredUnitAmountUsd,
                billedLocations = plan == BillingPlans.Workspace ? pricing?.Quantity : null,
                unitAmountUsd = pricing?.UnitAmountUsd,
                monthlyRecurringUsd = pricing?.MonthlyRecurringUsd,
                monthlyDiscountUsd = (pricing?.DiscountCents ?? 0) / 100m,
                interval = "month",
                status = business.Value<string>("billingStatus") ?? "not_configured",
                billingExempt = business.Value<bool?>("billingExempt") ?? false,
                renewalAt = business.Value<string>("billingRenewalAt"),
                cancelAtPeriodEnd = business.Value<bool?>("billingCancelAtPeriodEnd") ?? false,
                configured = settings.StripeConfigured && stripe.KeyReady,
                managedCallingConfigured = settings.ManagedCallingConfigured,
                testMode = stripe.TestMode,
                customerLinked = !string.IsNullOrWhiteSpace(business.Value<string>("stripeCustomerId"))
            });
        });
        staff.MapPost("/billing/checkout", async (BillingCheckout data, HttpContext ctx, CosmosStore store, StripeBillingService stripe, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            if (!settings.StripeConfigured || !stripe.KeyReady) throw new ApiError(503, "Billing is not configured yet.");
            var business = await store.Business(store.BusinessId, ct) ?? throw new ApiError(404, "Business not found.");
            var plan = BillingPlans.Normalize(data.Plan ?? business.Value<string>("selectedPlan") ?? BillingPlans.Workspace);
            await stripe.ValidatePrice(plan, ct);
            var billingStatus = business.Value<string>("billingStatus");
            if (billingStatus is "active" or "trialing" ||
                (business.Value<string>("stripeSubscriptionId") is { Length: > 0 } && !StripeBillingEndpoints.IsTerminal(billingStatus)))
                throw new ApiError(409, "This business already has a subscription. Use Manage Billing.");
            var now = DateTimeOffset.UtcNow;
            if (business.Value<string>("checkoutSessionUrl") is string existingUrl && DateTimeOffset.TryParse(business.Value<string>("checkoutSessionExpiresAt"), out var expires) && expires > now)
            {
                if (!BillingPlans.MatchesCheckout(business.Value<string>("checkoutSessionPlan"), plan))
                    throw new ApiError(409, "A Stripe Checkout for another plan is already open. Finish or cancel that Checkout before choosing a different plan.");
                return Results.Ok(new { url = existingUrl });
            }

            var lockId = "billing-checkout-lock"; var lockDoc = await store.Read(lockId, ct); var lockUntil = lockDoc?.Value<long?>("lockedUntil") ?? 0;
            var attempts = (lockDoc?.Value<int>("attempts") ?? 0) + 1;
            var lease = store.Document("billing-checkout-lock", lockId); lease["state"] = "InProgress"; lease["attempts"] = attempts; lease["lockedUntil"] = now.AddMinutes(3).ToUnixTimeSeconds(); lease["ttl"] = 86400;
            if (lockDoc is not null && lockUntil > now.ToUnixTimeSeconds()) throw new ApiError(409, "Checkout is already being prepared. Please retry in a moment.");
            try
            {
                if (lockDoc is null) await store.Create(lease, ct);
                else await store.Operations.ReplaceItemAsync(lease, lockId, store.BusinessKey, new ItemRequestOptions { IfMatchEtag = lockDoc.Value<string>("_etag") }, ct);
            }
            catch (CosmosException e) when (e.StatusCode is HttpStatusCode.Conflict or HttpStatusCode.PreconditionFailed) { throw new ApiError(409, "Checkout is already being prepared. Please retry in a moment."); }

            try
            {
                var customerId = business.Value<string>("stripeCustomerId");
                if (string.IsNullOrWhiteSpace(customerId))
                {
                    customerId = await stripe.CreateCustomer(store.BusinessId, business.Value<string>("name") ?? store.BusinessId, "bridgeway-customer-" + store.BusinessId, ct);
                    business["stripeCustomerId"] = customerId;
                }
                business["selectedPlan"] = plan; business["monthlyPriceUsd"] = settings.MonthlyPriceFor(plan);
                var savedCustomer = await store.Operations.ReplaceItemAsync(business, "business", store.BusinessKey, new ItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") }, ct); business["_etag"] = savedCustomer.ETag;
                var session = await stripe.CreateCheckout(store.BusinessId, business.Value<string>("name") ?? store.BusinessId, customerId!, plan, settings.PublicOrigin + "/staff?billing=pending", settings.PublicOrigin + "/staff?billing=cancelled", "bridgeway-checkout-" + store.BusinessId + "-" + attempts, ct, trialDays: business.Value<bool?>("customerSignup") == true && business.Value<string>("stripeSubscriptionId") is null ? BillingPlans.SignupTrialDays : null);
                var checkoutUrl = session.Value<string>("url") ?? throw new ApiError(503, "Stripe did not return a Checkout URL.");
                var expiresAt = DateTimeOffset.FromUnixTimeSeconds(session.Value<long>("expires_at")).ToString("O");
                business["checkoutSessionId"] = session.Value<string>("id"); business["checkoutSessionPlan"] = plan; business["checkoutSessionUrl"] = checkoutUrl; business["checkoutSessionExpiresAt"] = expiresAt;
                await store.Operations.ReplaceItemAsync(business, "business", store.BusinessKey, new ItemRequestOptions { IfMatchEtag = business.Value<string>("_etag") }, ct);
                var finalLock = await store.Read(lockId, ct); if (finalLock is not null) { finalLock["state"] = "Completed"; finalLock["lockedUntil"] = 0; await store.Operations.ReplaceItemAsync(finalLock, lockId, store.BusinessKey, new ItemRequestOptions { IfMatchEtag = finalLock.Value<string>("_etag") }, ct); }
                return Results.Ok(new { url = checkoutUrl });
            }
            catch
            {
                var failedLock = await store.Read(lockId, ct);
                if (failedLock is not null) { failedLock["state"] = "Failed"; failedLock["lockedUntil"] = 0; try { await store.Operations.ReplaceItemAsync(failedLock, lockId, store.BusinessKey, new ItemRequestOptions { IfMatchEtag = failedLock.Value<string>("_etag") }, ct); } catch (CosmosException e) when (e.StatusCode == HttpStatusCode.PreconditionFailed) { } }
                throw;
            }
        });
        staff.MapPost("/billing/portal", async (HttpContext ctx, CosmosStore store, StripeBillingService stripe, CancellationToken ct) =>
        {
            RequireAdmin(ctx);
            if (!stripe.KeyReady) throw new ApiError(503, "Billing is not configured yet.");
            var business = await store.Business(store.BusinessId, ct) ?? throw new ApiError(404, "Business not found.");
            var customerId = business.Value<string>("stripeCustomerId"); if (string.IsNullOrWhiteSpace(customerId)) throw new ApiError(409, "Subscribe before opening Manage Billing.");
            var url = await stripe.CreatePortal(customerId, settings.PublicOrigin + "/staff#billing", ct);
            return Results.Ok(new { url });
        });
    }
}



