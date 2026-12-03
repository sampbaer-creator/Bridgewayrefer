using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using Microsoft.Azure.Cosmos;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

public static class SupportAccess
{
    const string Cookie = "__Host-BridgeWay.Support";
    public static readonly TimeSpan IdleLimit = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan AbsoluteLimit = TimeSpan.FromHours(1);
    public sealed record StartRequest(string Reason, string CaseReference);

    static string Hash(string text) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(text)));
    static string Actor(HttpContext http) => Hash(http.User.FindFirstValue("tid") + ":" + http.User.FindFirstValue("oid"));
    static string SessionId(HttpContext http) => "support-" + Actor(http);
    static PartitionKey Scope => new(CosmosStore.PlatformPartition);
    static CookieOptions CookieOptions() => new() { Secure = true, HttpOnly = true, SameSite = SameSiteMode.Strict, Path = "/" };

    public static bool IsCurrent(long started, long lastUsed, long now) =>
        started <= lastUsed && lastUsed <= now &&
        now - started < (long)AbsoluteLimit.TotalSeconds && now - lastUsed < (long)IdleLimit.TotalSeconds;

    static JObject Audit(CosmosStore store, string actor, string business, string action, string? reason = null, string? caseReference = null)
    {
        var audit = store.Document("support-audit", "support-audit-" + Guid.NewGuid().ToString("N"), CosmosStore.PlatformPartition);
        audit["targetBusinessId"] = business;
        audit["actor"] = actor;
        audit["action"] = action;
        audit["reason"] = reason;
        audit["caseReference"] = caseReference;
        audit["ttl"] = -1;
        return audit;
    }

    public static void Map(RouteGroupBuilder admin)
    {
        var group = admin.MapGroup("/businesses/{businessId}/support-access");
        group.MapPost("", async (string businessId, StartRequest request, HttpContext http, CosmosStore store, TimeProvider clock, CancellationToken ct) =>
        {
            if (request.Reason is not ("activation" or "intake" or "workflow") ||
                !Regex.IsMatch(request.CaseReference ?? "", @"\ABW-[0-9]{1,12}\z"))
                throw new ApiError(400, "Choose a support reason and enter a case reference in the form BW-123.");
            await RequireWorkspace(store, businessId, ct);
            var actor = Actor(http);
            var now = clock.GetUtcNow();
            var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
            var session = store.Document("support-session", SessionId(http), CosmosStore.PlatformPartition);
            session["targetBusinessId"] = businessId;
            session["tokenHash"] = Hash(token);
            session["started"] = now.ToUnixTimeSeconds();
            session["lastUsed"] = now.ToUnixTimeSeconds();
            session["ttl"] = (int)AbsoluteLimit.TotalSeconds;
            using var batch = await store.Operations.CreateTransactionalBatch(Scope)
                .UpsertItem(session).CreateItem(Audit(store, actor, businessId, "inspection-opened", request.Reason, request.CaseReference)).ExecuteAsync(ct);
            CosmosStore.Check(batch);
            var cookie = CookieOptions();
            cookie.Expires = now.Add(AbsoluteLimit);
            http.Response.Cookies.Append(Cookie, token, cookie);
            return Results.Ok(new { expiresAt = now.Add(AbsoluteLimit) });
        });

        group.MapGet("/referrals", async (string businessId, HttpContext http, CosmosStore store, TimeProvider clock, CancellationToken ct) =>
        {
            var session = await RequireSession(http, store, businessId, clock, ct);
            await RequireWorkspace(store, businessId, ct);
            var rows = await store.RecentMaskedReferrals(businessId, ct);
            var now = clock.GetUtcNow().ToUnixTimeSeconds();
            if (!IsCurrent(session.Value<long>("started"), session.Value<long>("lastUsed"), now)) throw Expired();
            session["lastUsed"] = now;
            using var batch = await store.Operations.CreateTransactionalBatch(Scope)
                .ReplaceItem(SessionId(http), session, new TransactionalBatchItemRequestOptions { IfMatchEtag = session.Value<string>("_etag") })
                .CreateItem(Audit(store, Actor(http), businessId, "inspection-read")).ExecuteAsync(ct);
            CosmosStore.Check(batch);
            return Results.Ok(new { referrals = rows.Select(row => new
            {
                receivedDate = DateTimeOffset.TryParse(row.Value<string>("createdAt"), out var created)
                    ? TimeZoneInfo.ConvertTime(created, TimeZoneInfo.FindSystemTimeZoneById("America/Denver")).ToString("yyyy-MM-dd") : null,
                status = row.Value<string>("status") is { } status && Submission.Statuses.Contains(status) ? status : "Unavailable",
            }) });
        });

        group.MapPost("/end", async (string businessId, HttpContext http, CosmosStore store, TimeProvider clock, CancellationToken ct) =>
        {
            var session = await RequireSession(http, store, businessId, clock, ct);
            using var batch = await store.Operations.CreateTransactionalBatch(Scope)
                .DeleteItem(SessionId(http), new TransactionalBatchItemRequestOptions { IfMatchEtag = session.Value<string>("_etag") })
                .CreateItem(Audit(store, Actor(http), businessId, "inspection-ended")).ExecuteAsync(ct);
            CosmosStore.Check(batch);
            http.Response.Cookies.Delete(Cookie, CookieOptions());
            return Results.Ok(new { ok = true });
        });
    }

    static async Task<JObject> RequireSession(HttpContext http, CosmosStore store, string businessId, TimeProvider clock, CancellationToken ct)
    {
        if (http.Request.Cookies[Cookie] is not { Length: 64 } token) throw Expired();
        var session = await store.Read(store.Operations, SessionId(http), Scope, ct);
        if (session is null || session.Value<string>("targetBusinessId") != businessId ||
            session.Value<string>("tokenHash") != Hash(token) ||
            !IsCurrent(session.Value<long>("started"), session.Value<long>("lastUsed"), clock.GetUtcNow().ToUnixTimeSeconds())) throw Expired();
        return session;
    }

    static async Task RequireWorkspace(CosmosStore store, string businessId, CancellationToken ct)
    {
        if (!Regex.IsMatch(businessId, @"\A[A-Za-z0-9_-]{1,80}\z") ||
            await store.Business(businessId, ct) is not { } business ||
            business.Value<string>("deletedAt") is not null || BusinessRules.IsArchived(business))
            throw new ApiError(404, "Workspace unavailable.");
    }

    static ApiError Expired() => new(403, "Start a new support inspection for this business.");
}
