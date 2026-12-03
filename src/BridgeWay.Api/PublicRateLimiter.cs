using System.Net;
using Microsoft.Azure.Cosmos;

namespace BridgeWay.Api;

public sealed class PublicRateLimiter(TimeProvider clock, ILogger<PublicRateLimiter> logger)
{
    const int MaxKeys = 4096;
    readonly Dictionary<(string Business, string Key), int> hits = [];
    readonly object gate = new();
    long hour = -1;

    public async Task<bool> Allow(CosmosStore store, string key, int maximum, CancellationToken ct)
    {
        try { return await store.Allow(key, maximum, ct); }
        catch (CosmosException e) when ((int)e.StatusCode == 429 || (int)e.StatusCode >= 500 || e.StatusCode == HttpStatusCode.RequestTimeout)
        {
            return AllowFallback(store.BusinessId, key, maximum, (int)e.StatusCode);
        }
    }

    public bool AllowFallback(string business, string key, int maximum, int statusCode)
    {
        var current = clock.GetUtcNow().ToUnixTimeSeconds() / 3600;
        lock (gate)
        {
            if (current > hour)
            {
                logger.LogWarning("Using local public request limits after storage status {StatusCode}", statusCode);
                hour = current;
                hits.Clear();
            }
            var entry = (business, key);
            if (!hits.TryGetValue(entry, out var count) && hits.Count >= MaxKeys) return false;
            if (count >= maximum) return false;
            hits[entry] = count + 1;
            return true;
        }
    }
}
