using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Azure.Cosmos;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>
/// Platform outreach CRM: people and organizations the BridgeWay team reaches out to, a contact log, and a link to the
/// workspace (and so the Stripe subscription) a contact became. Everything lives in the platform partition.
/// Duplicates are blocked by "crm-key-*" documents: one per normalized email, phone, website domain and name, created
/// in the same transactional batch as the contact, so two admins can never add the same person at once.
/// Contacts hold contact details only; health information belongs in referrals.
/// </summary>
public static class CrmEndpoints
{
    public static readonly string[] Stages = ["lead", "contacted", "conversation", "customer", "lost"];
    public static readonly string[] Kinds = ["person", "organization"];
    static readonly string[] ActivityKinds = ["call", "text", "email", "meeting", "note"];
    static readonly string[] Outcomes = ["reached", "no_answer", "voicemail", "replied"];
    static readonly string[] PaidStatuses = ["active", "trialing", "past_due"];
    static readonly HashSet<string> FreeMailDomains = new(StringComparer.Ordinal)
    {
        "gmail.com", "googlemail.com", "yahoo.com", "hotmail.com", "outlook.com", "live.com", "msn.com", "icloud.com",
        "me.com", "mac.com", "aol.com", "proton.me", "protonmail.com", "gmx.com", "mail.com", "comcast.net", "att.net", "verizon.net",
    };
    static readonly Regex BusinessIdPattern = new(@"\A[A-Za-z0-9_-]{1,80}\z", RegexOptions.Compiled);

    static string Actor(HttpContext ctx) => "platform:" + (ctx.User.FindFirstValue("oid") ?? "unknown");
    static string ActorName(HttpContext ctx) =>
        ctx.User.FindFirstValue("name") ?? ctx.User.FindFirstValue("preferred_username") ?? ctx.User.FindFirstValue(ClaimTypes.Email) ?? "Admin";

    public static string? EmailKey(string? email) => string.IsNullOrWhiteSpace(email) ? null : email.Trim().ToLowerInvariant();
    public static string? PhoneKey(string? phone)
    {
        var digits = new string((phone ?? "").Where(char.IsDigit).ToArray());
        if (digits.Length == 11 && digits[0] == '1') digits = digits[1..];
        return digits.Length >= 7 ? digits : null;
    }
    public static string? DomainKey(string? website, string? email = null)
    {
        var host = "";
        if (!string.IsNullOrWhiteSpace(website))
        {
            var text = website.Trim().ToLowerInvariant();
            if (!text.Contains("://")) text = "https://" + text;
            if (Uri.TryCreate(text, UriKind.Absolute, out var uri)) host = uri.Host;
        }
        else if (EmailKey(email) is { } e && e.IndexOf('@') is var at and > 0) host = e[(at + 1)..];
        if (host.StartsWith("www.", StringComparison.Ordinal)) host = host[4..];
        return host.Contains('.') && !FreeMailDomains.Contains(host) ? host : null;
    }
    public static string? NameKey(string? name, string? organization)
    {
        static string Clean(string? s) => Regex.Replace((s ?? "").ToLowerInvariant(), @"[^a-z0-9]+", " ").Trim();
        var n = Clean(name);
        return n.Length == 0 ? null : Clean(organization) + "|" + n;
    }

    /// <summary>The uniqueness keys for a contact. Organizations own their website domain; people own their email and phone.</summary>
    public static List<string> Keys(JObject c)
    {
        var keys = new List<string>();
        var kind = c.Value<string>("kind");
        if (EmailKey(c.Value<string>("email")) is { } email) keys.Add("email:" + email);
        if (PhoneKey(c.Value<string>("phone")) is { } phone) keys.Add("phone:" + phone);
        if (kind == "organization" && DomainKey(c.Value<string>("website")) is { } domain) keys.Add("domain:" + domain);
        if (NameKey(c.Value<string>("name"), kind == "person" ? c.Value<string>("organization") : "") is { } name) keys.Add("name:" + kind + ":" + name);
        return keys.Distinct().ToList();
    }
    static string KeyId(string key) => "crm-key-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(key))).ToLowerInvariant()[..40];

    static string Clip(string? value, int max, string field)
    {
        var text = (value ?? "").Trim();
        if (text.Length > max) throw new ApiError(400, $"{field} must be {max} characters or fewer.");
        if (text.Any(ch => char.IsControl(ch) && ch is not '\n' and not '\r' and not '\t')) throw new ApiError(400, $"{field} contains characters that are not allowed.");
        return text;
    }

    /// <summary>Plain CLR values only: Results.Ok uses System.Text.Json, which cannot serialize Newtonsoft tokens.</summary>
    static object View(JObject c, string? suggestedBusinessId = null) => new
    {
        id = c.Value<string>("id"),
        kind = c.Value<string>("kind"),
        name = c.Value<string>("name"),
        organization = c.Value<string>("organization") ?? "",
        role = c.Value<string>("role") ?? "",
        email = c.Value<string>("email") ?? "",
        phone = c.Value<string>("phone") ?? "",
        website = c.Value<string>("website") ?? "",
        owner = c.Value<string>("owner") ?? "",
        tags = (c["tags"] as JArray)?.Select(t => t.ToString()).ToArray() ?? [],
        stage = c.Value<string>("stage"),
        lostReason = c.Value<string>("lostReason"),
        businessId = c.Value<string>("businessId_link"),
        source = c.Value<string>("source") ?? "manual",
        notes = c.Value<string>("notes") ?? "",
        lastOutreachAt = c.Value<string>("lastOutreachAt"),
        lastOutreachKind = c.Value<string>("lastOutreachKind"),
        lastOutreachOutcome = c.Value<string>("lastOutreachOutcome"),
        lastOutreachBy = c.Value<string>("lastOutreachBy"),
        createdAt = c.Value<string>("createdAt"),
        updatedAt = c.Value<string>("updatedAt"),
        etag = c.Value<string>("_etag"),
        suggestedBusinessId,
    };

    static JObject NewContact(CosmosStore store, CrmContactInput data, string actorName, string source)
    {
        var kind = Kinds.Contains(data.Kind) ? data.Kind : throw new ApiError(400, "Choose person or organization.");
        var name = Clip(data.Name, 160, "Name");
        if (name.Length == 0) throw new ApiError(400, "Enter a name.");
        var email = Clip(data.Email, 254, "Email").ToLowerInvariant();
        if (email.Length > 0 && !Endpoints.ValidEmail(email)) throw new ApiError(400, "Enter a valid email or leave it blank.");
        var c = store.Document("crm-contact", "crm-contact-" + Guid.NewGuid().ToString("N"));
        c["kind"] = kind; c["name"] = name; c["email"] = email;
        c["organization"] = Clip(data.Organization, 160, "Organization");
        c["role"] = Clip(data.Role, 120, "Role");
        c["phone"] = Clip(data.Phone, 40, "Phone");
        c["website"] = Clip(data.Website, 200, "Website");
        c["owner"] = Clip(data.Owner, 120, "Owner");
        c["notes"] = Clip(data.Notes, 2000, "Notes");
        c["tags"] = new JArray((data.Tags ?? []).Select(t => Clip(t, 40, "Tag")).Where(t => t.Length > 0).Distinct().Take(12));
        c["stage"] = "lead"; c["source"] = source; c["createdBy"] = actorName; c["updatedAt"] = c["createdAt"];
        return c;
    }

    /// <summary>Finds which existing contact owns any of these keys, for a helpful duplicate message.</summary>
    static async Task<JObject?> Owner(CosmosStore store, IEnumerable<string> keys, string? exceptId, CancellationToken ct)
    {
        foreach (var key in keys)
        {
            var doc = await store.Read(KeyId(key), ct);
            var contactId = doc?.Value<string>("contactId");
            if (contactId is null || contactId == exceptId) continue;
            if (await store.Read(contactId, ct) is { } contact) return contact;
        }
        return null;
    }

    static ApiError Duplicate(JObject existing)
    {
        var last = existing.Value<string>("lastOutreachAt");
        var by = existing.Value<string>("lastOutreachBy");
        var when = last is null ? "not contacted yet" : $"last contacted {DateTimeOffset.Parse(last):MMM d, yyyy}" + (by is null ? "" : $" by {by}");
        return new ApiError(409, $"Already in Outreach: {existing.Value<string>("name")} ({when}).", existing.Value<string>("id"));
    }

    static async Task CreateWithKeys(CosmosStore store, JObject contact, CancellationToken ct)
    {
        var keys = Keys(contact);
        var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(contact);
        foreach (var key in keys)
        {
            var doc = store.Document("crm-key", KeyId(key)); doc["contactId"] = contact["id"];
            batch.CreateItem(doc);
        }
        using var result = await batch.ExecuteAsync(ct);
        if (result.IsSuccessStatusCode) return;
        if (Enumerable.Range(0, result.Count).Any(i => result[i].StatusCode == HttpStatusCode.Conflict)
            && await Owner(store, keys, null, ct) is { } existing) throw Duplicate(existing);
        CosmosStore.Check(result);
    }

    public static void Map(RouteGroupBuilder admin)
    {
        var crm = admin.MapGroup("/crm");

        crm.MapGet("", async (CosmosStore store, CancellationToken ct) =>
        {
            store.UseBusiness(CosmosStore.PlatformPartition);
            var contacts = await store.Query("crm-contact", limit: 5000, ct: ct);
            var businesses = await store.AllBusinesses(ct);
            // Walkthrough requests become leads once: the lead id is derived from the request id.
            var known = contacts.Select(c => c.Value<string>("demoRequestId"))
                .Concat((await store.Query("crm-contact-import", limit: 2000, ct: ct)).Select(m => m.Value<string>("demoRequestId")))
                .Where(id => id is not null).ToHashSet();
            foreach (var request in await store.Query("demo-request", limit: 500, ct: ct))
            {
                var requestId = request.Value<string>("id")!;
                if (known.Contains(requestId)) continue;
                var lead = NewContact(store, new CrmContactInput("person", request.Value<string>("name") ?? "Walkthrough request",
                    request.Value<string>("businessName"), null, request.Value<string>("email"), request.Value<string>("phone"), null, null,
                    ["walkthrough"], request.Value<string>("notes")), "Website form", "walkthrough");
                lead["id"] = "crm-contact-" + requestId; lead["demoRequestId"] = requestId; lead["createdAt"] = request["createdAt"]; lead["updatedAt"] = request["createdAt"];
                if (request.Value<bool?>("contacted") == true) { lead["stage"] = "contacted"; }
                try { await CreateWithKeys(store, lead, ct); contacts.Add(lead); }
                catch (ApiError e) when (e.Status == 409)
                {
                    // Already known under another record: mark the request imported so it is not retried.
                    var marker = store.Document("crm-contact-import", "crm-import-" + requestId); marker["demoRequestId"] = requestId;
                    try { await store.Create(marker, ct); } catch (CosmosException x) when (x.StatusCode == HttpStatusCode.Conflict) { }
                }
            }
            // A linked workspace that is paying moves its contact to Customer.
            var billing = businesses.ToDictionary(b => b.Value<string>("businessId") ?? "", b => b.Value<string>("billingStatus") ?? "", StringComparer.Ordinal);
            foreach (var contact in contacts.Where(c => c.Value<string>("businessId_link") is { } id && billing.TryGetValue(id, out var status) && PaidStatuses.Contains(status) && c.Value<string>("stage") != "customer").ToList())
            {
                var previous = contact.Value<string>("stage");
                contact["stage"] = "customer"; contact["lostReason"] = null; contact["updatedAt"] = DateTimeOffset.UtcNow.ToString("O");
                var entry = store.Document("crm-activity", "crm-activity-auto-" + Guid.NewGuid().ToString("N"));
                entry["contactId"] = contact["id"]; entry["kind"] = "system"; entry["occurredAt"] = contact["updatedAt"]; entry["actor"] = "Stripe";
                entry["body"] = $"Subscription is {billing[contact.Value<string>("businessId_link")!]}: moved from {previous} to customer.";
                try
                {
                    using var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                        .ReplaceItem(contact.Value<string>("id"), contact, new TransactionalBatchItemRequestOptions { IfMatchEtag = contact.Value<string>("_etag") })
                        .CreateItem(entry).ExecuteAsync(ct);
                    if (result.IsSuccessStatusCode) contact["_etag"] = result[0].ETag;
                    else contact["stage"] = previous;
                }
                catch (CosmosException) { contact["stage"] = previous; }
            }

            // Suggest a workspace for unlinked contacts whose email or website domain matches the workspace alert email.
            var byEmail = new Dictionary<string, string>(StringComparer.Ordinal); var byDomain = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var b in businesses)
            {
                var id = b.Value<string>("businessId"); var alert = EmailKey(b.Value<string>("alertEmail"));
                if (id is null || alert is null) continue;
                byEmail.TryAdd(alert, id);
                if (DomainKey(null, alert) is { } d) byDomain.TryAdd(d, id);
            }
            string? Suggest(JObject c)
            {
                if (c.Value<string>("businessId_link") is not null) return null;
                if (EmailKey(c.Value<string>("email")) is { } e && byEmail.TryGetValue(e, out var a)) return a;
                var domain = DomainKey(c.Value<string>("website"), c.Value<string>("email"));
                return domain is not null && byDomain.TryGetValue(domain, out var b) ? b : null;
            }
            return Results.Ok(new
            {
                contacts = contacts.OrderByDescending(c => c.Value<string>("updatedAt"), StringComparer.Ordinal)
                    .Select(c => View(c, Suggest(c))),
            });
        });

        crm.MapPost("/contacts", async (CrmContactInput data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            store.UseBusiness(CosmosStore.PlatformPartition);
            var contact = NewContact(store, data, ActorName(ctx), "manual");
            await CreateWithKeys(store, contact, ct);
            await store.Create(store.Audit(Actor(ctx), "crm-contact-created", contact.Value<string>("id")!), ct);
            return Results.Ok(View((await store.Read(contact.Value<string>("id")!, ct))!));
        });

        crm.MapPost("/import", async (CrmImport data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            store.UseBusiness(CosmosStore.PlatformPartition);
            if (data.Contacts is not { Count: > 0 and <= 500 }) throw new ApiError(400, "Import between 1 and 500 contacts at a time.");
            var created = 0; var duplicates = new List<string>(); var invalid = new List<string>();
            foreach (var row in data.Contacts)
            {
                try { await CreateWithKeys(store, NewContact(store, row with { Kind = Kinds.Contains(row.Kind) ? row.Kind : "person" }, ActorName(ctx), "import"), ct); created++; }
                catch (ApiError e) when (e.Status == 409) { duplicates.Add(row.Name ?? ""); }
                catch (ApiError) { invalid.Add(row.Name ?? ""); }
            }
            await store.Create(store.Audit(Actor(ctx), "crm-import:" + created, "crm"), ct);
            return Results.Ok(new { created, duplicates, invalid });
        });

        crm.MapPatch("/contacts/{id}", async (string id, CrmContactUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            store.UseBusiness(CosmosStore.PlatformPartition);
            var contact = await store.Read(id, ct);
            if (contact?.Value<string>("type") != "crm-contact") throw new ApiError(404, "Contact not found.");
            var oldKeys = Keys(contact);
            var previousStage = contact.Value<string>("stage");
            if (data.Name is not null) { var name = Clip(data.Name, 160, "Name"); if (name.Length == 0) throw new ApiError(400, "Enter a name."); contact["name"] = name; }
            if (data.Email is not null)
            {
                var email = Clip(data.Email, 254, "Email").ToLowerInvariant();
                if (email.Length > 0 && !Endpoints.ValidEmail(email)) throw new ApiError(400, "Enter a valid email or leave it blank.");
                contact["email"] = email;
            }
            if (data.Organization is not null) contact["organization"] = Clip(data.Organization, 160, "Organization");
            if (data.Role is not null) contact["role"] = Clip(data.Role, 120, "Role");
            if (data.Phone is not null) contact["phone"] = Clip(data.Phone, 40, "Phone");
            if (data.Website is not null) contact["website"] = Clip(data.Website, 200, "Website");
            if (data.Owner is not null) contact["owner"] = Clip(data.Owner, 120, "Owner");
            if (data.Notes is not null) contact["notes"] = Clip(data.Notes, 2000, "Notes");
            if (data.Tags is not null) contact["tags"] = new JArray(data.Tags.Select(t => Clip(t, 40, "Tag")).Where(t => t.Length > 0).Distinct().Take(12));
            if (data.BusinessId is not null)
            {
                if (data.BusinessId.Length == 0) contact.Remove("businessId_link");
                else
                {
                    if (!BusinessIdPattern.IsMatch(data.BusinessId) || await store.Business(data.BusinessId, ct) is null) throw new ApiError(404, "Workspace not found.");
                    contact["businessId_link"] = data.BusinessId;
                }
            }
            if (data.Stage is not null)
            {
                if (!Stages.Contains(data.Stage)) throw new ApiError(400, "Choose a valid stage.");
                var reason = Clip(data.LostReason, 500, "Reason");
                if (data.Stage == "lost" && reason.Length == 0) throw new ApiError(400, "Enter why this contact is not interested.");
                contact["stage"] = data.Stage;
                if (data.Stage == "lost") contact["lostReason"] = reason; else contact.Remove("lostReason");
            }
            contact["updatedAt"] = DateTimeOffset.UtcNow.ToString("O");

            var newKeys = Keys(contact);
            var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem(id, contact, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag });
            foreach (var key in oldKeys.Except(newKeys)) batch.DeleteItem(KeyId(key));
            foreach (var key in newKeys.Except(oldKeys)) { var doc = store.Document("crm-key", KeyId(key)); doc["contactId"] = id; batch.CreateItem(doc); }
            if (data.Stage is not null && data.Stage != previousStage)
            {
                var entry = store.Document("crm-activity", "crm-activity-stage-" + Guid.NewGuid().ToString("N"));
                entry["contactId"] = id; entry["kind"] = "stage"; entry["occurredAt"] = contact["updatedAt"]; entry["actor"] = ActorName(ctx);
                entry["body"] = $"Moved from {previousStage} to {data.Stage}" + (data.Stage == "lost" ? ": " + contact.Value<string>("lostReason") : ".");
                batch.CreateItem(entry);
            }
            using var result = await batch.ExecuteAsync(ct);
            if (!result.IsSuccessStatusCode && Enumerable.Range(0, result.Count).Any(i => result[i].StatusCode == HttpStatusCode.Conflict)
                && await Owner(store, newKeys.Except(oldKeys), id, ct) is { } existing) throw Duplicate(existing);
            CosmosStore.Check(result);
            await store.Create(store.Audit(Actor(ctx), "crm-contact-updated", id), ct);
            return Results.Ok(View((await store.Read(id, ct))!));
        });

        crm.MapDelete("/contacts/{id}", async (string id, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            store.UseBusiness(CosmosStore.PlatformPartition);
            JObject? contact = null;
            // Delete the contact with its current keys, guarded by its etag. A concurrent edit changes the keys,
            // so re-read and retry rather than leave a key document pointing at a deleted contact.
            for (var attempt = 0; ; attempt++)
            {
                contact = await store.Read(id, ct);
                if (contact?.Value<string>("type") != "crm-contact") return Results.NoContent();
                var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey)
                    .DeleteItem(id, new TransactionalBatchItemRequestOptions { IfMatchEtag = contact.Value<string>("_etag") });
                foreach (var key in Keys(contact)) batch.DeleteItem(KeyId(key));
                using var result = await batch.ExecuteAsync(ct);
                if (result.IsSuccessStatusCode) break;
                if (attempt == 2) throw new ApiError(409, "This contact changed. Refresh and try again.");
            }
            if (contact.Value<string>("demoRequestId") is { } requestId)
            {
                var marker = store.Document("crm-contact-import", "crm-import-" + requestId); marker["demoRequestId"] = requestId;
                try { await store.Create(marker, ct); } catch (CosmosException x) when (x.StatusCode == HttpStatusCode.Conflict) { }
            }
            await store.Create(store.Audit(Actor(ctx), "crm-contact-deleted", id), ct);
            return Results.NoContent();
        });

        crm.MapGet("/contacts/{id}/activity", async (string id, CosmosStore store, CancellationToken ct) =>
        {
            store.UseBusiness(CosmosStore.PlatformPartition);
            var rows = await store.CrmActivity(id, ct);
            return Results.Ok(new
            {
                activity = rows.Select(a => new
                {
                    id = a.Value<string>("id"), kind = a.Value<string>("kind"), outcome = a.Value<string>("outcome"), body = a.Value<string>("body"),
                    occurredAt = a.Value<string>("occurredAt"), createdAt = a.Value<string>("createdAt"), actor = a.Value<string>("actor"),
                }),
            });
        });

        crm.MapPost("/contacts/{id}/activity", async (string id, CrmActivityCreate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            store.UseBusiness(CosmosStore.PlatformPartition);
            if (!Guid.TryParse(data.ClientId, out _)) throw new ApiError(400, "Missing request id.");
            if (!ActivityKinds.Contains(data.Kind)) throw new ApiError(400, "Choose call, text, email, meeting or note.");
            var body = Clip(data.Body, 2000, "Note");
            string? outcome = null;
            if (data.Kind == "note") { if (body.Length == 0) throw new ApiError(400, "Enter a note."); }
            else outcome = Outcomes.Contains(data.Outcome ?? "") ? data.Outcome : throw new ApiError(400, "Choose an outcome.");
            var now = DateTimeOffset.UtcNow;
            var occurred = now;
            if (!string.IsNullOrWhiteSpace(data.OccurredAt))
            {
                if (!DateTimeOffset.TryParse(data.OccurredAt, out occurred) || occurred > now.AddMinutes(5) || occurred < now.AddDays(-365))
                    throw new ApiError(400, "Choose a time within the last year.");
            }
            var activityId = "crm-activity-" + data.ClientId;
            if (await store.Read(activityId, ct) is not null) return Results.Ok(new { ok = true, duplicate = true });
            var contact = await store.Read(id, ct);
            if (contact?.Value<string>("type") != "crm-contact") throw new ApiError(404, "Contact not found.");

            var entry = store.Document("crm-activity", activityId);
            entry["contactId"] = id; entry["kind"] = data.Kind; entry["outcome"] = outcome; entry["body"] = body;
            entry["occurredAt"] = occurred.ToString("O"); entry["actor"] = ActorName(ctx);
            var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(entry);
            var stageChanged = false;
            if (data.Kind != "note")
            {
                var last = contact.Value<string>("lastOutreachAt");
                if (last is null || string.CompareOrdinal(last, entry.Value<string>("occurredAt")) < 0)
                {
                    contact["lastOutreachAt"] = entry["occurredAt"]; contact["lastOutreachKind"] = data.Kind;
                    contact["lastOutreachOutcome"] = outcome; contact["lastOutreachBy"] = entry["actor"];
                }
                var stage = contact.Value<string>("stage");
                // Outreach moves a lead to Contacted; a reply or a meeting moves it on to In conversation. Never moves backwards.
                var next = (outcome == "replied" || (data.Kind == "meeting" && outcome == "reached")) ? "conversation" : "contacted";
                if (stage == "lead" || (stage == "contacted" && next == "conversation")) { contact["stage"] = next; stageChanged = true; }
                contact["updatedAt"] = now.ToString("O");
                batch.ReplaceItem(id, contact, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag });
            }
            using var result = await batch.ExecuteAsync(ct);
            CosmosStore.Check(result);
            await store.Create(store.Audit(Actor(ctx), "crm-activity:" + data.Kind, id), ct);
            return Results.Ok(new { ok = true, stageChanged, contact = View((await store.Read(id, ct))!) });
        });
    }
}
