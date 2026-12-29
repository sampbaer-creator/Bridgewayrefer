using System.Globalization;
using System.Net;
using System.Security.Claims;
using Microsoft.Azure.Cosmos;
using Newtonsoft.Json.Linq;

namespace BridgeWay.Api;

/// <summary>What was left out stays as it is. An empty phone or notes clears it.</summary>
public sealed record WalkthroughRequestUpdate(string? Etag, bool? Contacted = null, string? Name = null, string? BusinessName = null, string? Email = null, string? Phone = null, string? Notes = null);

/// <summary>
/// The website's Request a walkthrough form. Salespeople share one list: each sees and can correct every request.
/// Only a platform admin can delete one.
/// </summary>
public static class WalkthroughRequests
{
    /// <summary>How long a request is kept after it was sent. Cosmos counts from the last change, so a change sets what is left.</summary>
    public const int KeepSeconds = 7776000;
    const string Prefix = "demo-request-";

    public static async Task<IResult> List(CosmosStore store, CancellationToken ct)
    {
        store.UseBusiness(CosmosStore.PlatformPartition);
        var rows = await store.Query("demo-request", limit: 1000, ct: ct);
        return Results.Ok(new { requests = rows.OrderByDescending(r => r.Value<string>("createdAt"), StringComparer.Ordinal).Select(Row) });
    }

    static object Row(JObject r) => new
    {
        id = Guid.Parse(r.Value<string>("id")![Prefix.Length..]), contacted = r.Value<bool?>("contacted") ?? false,
        name = r.Value<string>("name"), email = r.Value<string>("email"), businessName = r.Value<string>("businessName"),
        interest = r.Value<string>("interest"), nfcCardQuantity = r.Value<int?>("nfcCardQuantity"),
        notes = r.Value<string>("notes"), phone = r.Value<string>("phone"), createdAt = r.Value<string>("createdAt"), etag = r.Value<string>("_etag"),
    };

    /// <summary>Applies a change, with the same limits as the public form.</summary>
    public static void Apply(JObject request, WalkthroughRequestUpdate data, DateTimeOffset now)
    {
        void Required(string key, string? value)
        {
            if (value is null) return;
            var text = value.Trim();
            if (text.Length is < 1 or > 120 || text.Any(char.IsControl)) throw new ApiError(400, "Add a name and a business.");
            request[key] = text;
        }
        void Optional(string key, string? value, int max, bool lines)
        {
            if (value is null) return;
            var text = value.Trim();
            if (text.Length > max || text.Any(c => char.IsControl(c) && !(lines && c is ('\n' or '\r' or '\t')))) throw new ApiError(400, "Check the " + key + ".");
            if (text.Length == 0) request.Remove(key); else request[key] = text;
        }
        Required("name", data.Name); Required("businessName", data.BusinessName);
        if (data.Email is not null)
        {
            var email = data.Email.Trim().ToLowerInvariant();
            if (!WalkthroughEmails.ValidContactEmail(email)) throw new ApiError(400, "Enter a valid email address.");
            request["email"] = email;
        }
        Optional("phone", data.Phone, 40, false); Optional("notes", data.Notes, 1000, true);
        if (data.Contacted is bool contacted) request["contacted"] = contacted;
        if (DateTimeOffset.TryParse(request.Value<string>("createdAt"), CultureInfo.InvariantCulture, DateTimeStyles.None, out var created))
            request["ttl"] = (int)Math.Clamp((created.AddSeconds(KeepSeconds) - now).TotalSeconds, 1, KeepSeconds);
    }

    public static void MapWalkthroughRequests(this WebApplication app, Settings settings)
    {
        var sales = app.MapGroup("/api/sales/requests");
        sales.AddEndpointFilter((context, next) => SalesAccess.AllowSales(context, next, settings));

        sales.MapGet("", List);

        sales.MapPatch("/{id:guid}", async (Guid id, WalkthroughRequestUpdate data, HttpContext ctx, CosmosStore store, CancellationToken ct) =>
        {
            if (string.IsNullOrEmpty(data.Etag)) throw new ApiError(400, "Refresh and try again.");
            store.UseBusiness(CosmosStore.PlatformPartition);
            var request = await store.Read(Prefix + id, ct);
            if (request?.Value<string>("type") != "demo-request") throw new ApiError(404, "This request is no longer here. Refresh the list.");
            Apply(request, data, DateTimeOffset.UtcNow);
            var actor = (SalesAccess.Current(ctx) is null ? "platform:" : "sales:") + (ctx.User.FindFirstValue("oid") ?? "unknown");
            using var result = await store.Operations.CreateTransactionalBatch(store.BusinessKey)
                .ReplaceItem(Prefix + id, request, new TransactionalBatchItemRequestOptions { IfMatchEtag = data.Etag })
                .CreateItem(store.Audit(actor, "demo-request-updated", Prefix + id)).ExecuteAsync(ct);
            if (result.Any(r => r.StatusCode == HttpStatusCode.NotFound)) throw new ApiError(404, "This request is no longer here. Refresh the list.");
            if (result.Any(r => r.StatusCode == HttpStatusCode.PreconditionFailed)) throw new ApiError(409, "Someone else changed this request. Refresh and try again.");
            CosmosStore.Check(result);
            request["_etag"] = result[0].ETag;
            return Results.Ok(Row(request));
        });
    }
}
