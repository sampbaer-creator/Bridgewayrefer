using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Azure.Cosmos;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

public sealed record SalesAccessCreate(string? Email);
public sealed record SalesAccessRedeem(string? Token);

/// <summary>
/// Limited access for people who sell BridgeWay. A salesperson can issue setup links, see the customers they
/// added and work the website's walkthrough requests, and nothing else: no referrals, billing, cards or other workspaces. A platform admin grants access with a
/// single-use link that binds the first matching sign-in, and can remove it at any time. They may offer any price an
/// admin can; each customer keeps the salesperson and price, so a limit can be set from real numbers later.
/// </summary>
public static class SalesAccess
{
    public const int LinkDays = 7;
    const string ItemKey = "sales-access";

    public static string? DocumentId(string? token) =>
        token is not null && Regex.IsMatch(token, @"\A[0-9a-f]{64}\z")
            ? "sales-access-" + Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(token))).ToLowerInvariant()
            : null;

    public static bool IsRedeemable(JObject? access, string email, DateTimeOffset now) =>
        access?.Value<string>("type") == "sales-access" && access.Value<string>("state") == "Pending" &&
        string.Equals(access.Value<string>("email"), email, StringComparison.OrdinalIgnoreCase) &&
        DateTimeOffset.TryParse(access.Value<string>("expiresAt"), System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out var expires) && expires > now;

    public static bool Grants(JObject access, string? tenant, string? oid) =>
        access.Value<string>("type") == "sales-access" && access.Value<string>("state") == "Active" &&
        !string.IsNullOrWhiteSpace(tenant) && !string.IsNullOrWhiteSpace(oid) &&
        string.Equals(access.Value<string>("tenant"), tenant, StringComparison.OrdinalIgnoreCase) &&
        string.Equals(access.Value<string>("oid"), oid, StringComparison.OrdinalIgnoreCase);

    /// <summary>The signed-in salesperson's access for this request, or null for a platform admin.</summary>
    public static JObject? Current(HttpContext ctx) => ctx.Items[ItemKey] as JObject;

    /// <summary>A platform admin (no sales access) manages every customer; a salesperson only the ones they added.</summary>
    public static bool CanManage(JObject? access, string actor, JObject business) =>
        access is null || business.Value<string>("createdBy") == actor;

    /// <summary>What a salesperson's customers record as <c>createdBy</c>, for a platform admin viewing that salesperson's page.</summary>
    public static async Task<string> CreatorOf(string id, CosmosStore store, CancellationToken ct)
    {
        if (!Regex.IsMatch(id, @"\Asales-access-[0-9a-f]{64}\z")) throw new ApiError(404, "Sales access not found.");
        store.UseBusiness(CosmosStore.PlatformPartition);
        var access = await store.Read(id, ct);
        if (access?.Value<string>("type") != "sales-access" || access.Value<string>("state") != "Active") throw new ApiError(404, "Sales access not found.");
        return "sales:" + access.Value<string>("oid");
    }

    static async Task<JObject?> Find(ClaimsPrincipal user, CosmosStore store, Settings settings, CancellationToken ct)
    {
        var tenant = user.FindFirstValue("tid"); var oid = user.FindFirstValue("oid");
        if (user.Identity?.IsAuthenticated != true || !settings.AcceptsStaffTenant(tenant)) return null;
        store.UseBusiness(CosmosStore.PlatformPartition);
        return (await store.Query("sales-access", ct: ct)).FirstOrDefault(access => Grants(access, tenant, oid));
    }

    /// <summary>Setup-link endpoints accept a platform admin or an active salesperson.</summary>
    public static async ValueTask<object?> AllowSales(EndpointFilterInvocationContext context, EndpointFilterDelegate next, Settings settings)
    {
        var http = context.HttpContext;
        if (http.User.Identity?.IsAuthenticated != true) throw new ApiError(401, "Please sign in.");
        if (!settings.IsPlatformAdmin(http.User))
            http.Items[ItemKey] = await Find(http.User, http.RequestServices.GetRequiredService<CosmosStore>(), settings, http.RequestAborted)
                ?? throw new ApiError(403, "Platform administrator access is required.");
        return await next(context);
    }

    static object Row(JObject access) => new
    {
        id = access.Value<string>("id"), email = access.Value<string>("email"),
        state = access.Value<string>("state"), expiresAt = access.Value<string>("expiresAt"),
    };

    public static void MapSalesAccess(this WebApplication app, Settings settings)
    {
        static string Actor(HttpContext ctx) => "platform:" + (ctx.User.FindFirstValue("oid") ?? "unknown");

        var admin = app.MapGroup("/api/admin/sales");
        admin.AddEndpointFilter(async (context, next) =>
        {
            var user = context.HttpContext.User;
            if (user.Identity?.IsAuthenticated != true) throw new ApiError(401, "Please sign in.");
            if (!settings.IsPlatformAdmin(user)) throw new ApiError(403, "Platform administrator access is required.");
            context.HttpContext.RequestServices.GetRequiredService<CosmosStore>().UseBusiness(CosmosStore.PlatformPartition);
            return await next(context);
        });

        admin.MapGet("", async (CosmosStore store, CancellationToken ct) => Results.Ok(new
        {
            people = (await store.Query("sales-access", ct: ct)).Where(a => a.Value<string>("state") is "Pending" or "Active").Select(Row),
        }));

        admin.MapPost("", async (SalesAccessCreate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            var email = data.Email?.Trim().ToLowerInvariant() ?? "";
            if (!Endpoints.ValidEmail(email)) throw new ApiError(400, "Enter the salesperson's email address.");
            var existing = (await store.Query("sales-access", ct: ct)).Where(a => a.Value<string>("email") == email).ToList();
            if (existing.Any(a => a.Value<string>("state") == "Active")) throw new ApiError(409, "This person already has sales access.");

            var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32)).ToLowerInvariant();
            var access = store.Document("sales-access", DocumentId(token)!);
            access["email"] = email; access["state"] = "Pending";
            access["expiresAt"] = DateTimeOffset.UtcNow.AddDays(LinkDays).ToString("O"); access["createdBy"] = Actor(ctx);
            var batch = store.Operations.CreateTransactionalBatch(store.BusinessKey).CreateItem(access).CreateItem(store.Audit(Actor(ctx), "platform-sales-invite", email));
            // An earlier unused link for the same person stops working.
            foreach (var old in existing.Where(a => a.Value<string>("state") == "Pending"))
            {
                old["state"] = "Revoked";
                batch.ReplaceItem(old.Value<string>("id")!, old, new TransactionalBatchItemRequestOptions { IfMatchEtag = old.Value<string>("_etag") });
            }
            using var result = await batch.ExecuteAsync(ct);
            CosmosStore.Check(result);
            return Results.Json(new { link = settings.PublicOrigin + "/sales#token=" + token, email }, statusCode: 201);
        });

        admin.MapDelete("/{id}", async (string id, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (!Regex.IsMatch(id, @"\Asales-access-[0-9a-f]{64}\z")) throw new ApiError(404, "Sales access not found.");
            var access = await store.Read(id, ct);
            if (access?.Value<string>("type") != "sales-access") throw new ApiError(404, "Sales access not found.");
            access["state"] = "Revoked"; access["revokedAt"] = DateTimeOffset.UtcNow.ToString("O"); access["revokedBy"] = Actor(ctx);
            using var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem(id, access, new TransactionalBatchItemRequestOptions { IfMatchEtag = access.Value<string>("_etag") })
                .CreateItem(store.Audit(Actor(ctx), "platform-sales-revoke", access.Value<string>("email") ?? id)).ExecuteAsync(ct);
            CosmosStore.Check(result);
            return Results.Ok(new { ok = true });
        });

        app.MapGet("/api/sales/session", async (HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) throw new ApiError(401, "Please sign in.");
            var access = await Find(ctx.User, store, settings, ct); var admin = settings.IsPlatformAdmin(ctx.User);
            if (access is null && !admin) throw new ApiError(403, "This account does not have sales access. Ask BridgeWay for a link.");
            // A platform admin may look at a salesperson's page without being one.
            return Results.Ok(new { email = access?.Value<string>("email") ?? ctx.User.FindFirstValue("email") ?? ctx.User.FindFirstValue("preferred_username") ?? "", salesperson = access is not null, admin });
        });

        app.MapPost("/api/sales/accept", async (SalesAccessRedeem data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (ctx.User.Identity?.IsAuthenticated != true) throw new ApiError(401, "Sign in to accept this link.");
            var tenant = ctx.User.FindFirstValue("tid"); var oid = ctx.User.FindFirstValue("oid");
            if (string.IsNullOrWhiteSpace(oid) || !settings.AcceptsStaffTenant(tenant)) throw new ApiError(403, "Access denied.");
            var id = DocumentId(data.Token) ?? throw new ApiError(400, "This sales link is invalid.");
            var email = (ctx.User.FindFirstValue("email") ?? ctx.User.FindFirstValue("preferred_username") ?? "").Trim().ToLowerInvariant();
            if (email.Length == 0 || (tenant == Settings.GoogleTenant && ctx.User.FindFirstValue("bridgeway_google_email_authoritative") != "true"))
                throw new ApiError(403, "Sign in with the email address that received this link.");
            store.UseBusiness(CosmosStore.PlatformPartition);
            var access = await store.Read(id, ct);
            if (access is not null && Grants(access, tenant, oid)) return Results.Ok(new { ok = true });
            if (!IsRedeemable(access, email, DateTimeOffset.UtcNow)) throw new ApiError(403, "This sales link has expired, was already used, or was sent to another account.");
            access!["state"] = "Active"; access["tenant"] = tenant; access["oid"] = oid; access["acceptedAt"] = DateTimeOffset.UtcNow.ToString("O");
            using var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem(id, access, new TransactionalBatchItemRequestOptions { IfMatchEtag = access.Value<string>("_etag") })
                .CreateItem(store.Audit("sales:" + oid, "sales-access-accepted", id)).ExecuteAsync(ct);
            if (result.Any(r => r.StatusCode == HttpStatusCode.PreconditionFailed)) throw new ApiError(409, "This link changed. Open it again.");
            CosmosStore.Check(result);
            return Results.Ok(new { ok = true });
        });
    }
}
