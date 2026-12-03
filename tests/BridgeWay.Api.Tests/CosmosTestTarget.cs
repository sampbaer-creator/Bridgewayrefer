using Microsoft.Azure.Cosmos;

/// <summary>
/// Chooses where the opt-in live Cosmos test runs, and refuses the dangerous default.
///
/// Emulator (recommended): set BRIDGEWAY_LIVE_COSMOS_EMULATOR_CONNECTION_STRING to a Cosmos DB emulator. Accepted ONLY for
/// loopback endpoints, so an account key can never be pointed at a real account by mistake. The database and containers are
/// created the same way scripts/Initialize-Cosmos.ps1 does.
/// </summary>
public static class CosmosTestTarget
{
    public const string EmulatorVariable = "BRIDGEWAY_LIVE_COSMOS_EMULATOR_CONNECTION_STRING";

    public sealed record Plan(Uri Endpoint, string Database, string ConnectionString);

    public static Plan Decide(Func<string, string?> env)
    {
        var connection = env(EmulatorVariable);
        if (string.IsNullOrWhiteSpace(connection))
            throw new InvalidOperationException($"Configure a loopback Cosmos emulator with {EmulatorVariable}.");
        return new Plan(EmulatorEndpoint(connection), env("BRIDGEWAY_LIVE_COSMOS_DATABASE") ?? "bridgeway-ci", connection);
    }

    public static async Task<(CosmosClient Client, string Database)> Connect()
    {
        var plan = Decide(Environment.GetEnvironmentVariable);
        var options = new CosmosClientOptions { ConnectionMode = ConnectionMode.Gateway, LimitToEndpoint = true };
        // Local emulators present a self-signed certificate. Safe here because the endpoint is verified to be loopback.
        if (plan.Endpoint.Scheme == Uri.UriSchemeHttps)
            options.HttpClientFactory = () => new HttpClient(new HttpClientHandler { ServerCertificateCustomValidationCallback = HttpClientHandler.DangerousAcceptAnyServerCertificateValidator });
        var client = new CosmosClient(plan.ConnectionString, options);
        await EnsureSchema(client, plan.Database);
        return (client, plan.Database);
    }

    /// <summary>Extracts and validates the endpoint. Throws unless it is a loopback address.</summary>
    public static Uri EmulatorEndpoint(string connectionString)
    {
        var raw = connectionString.Split(';', StringSplitOptions.RemoveEmptyEntries)
            .Select(part => part.Trim()).FirstOrDefault(part => part.StartsWith("AccountEndpoint=", StringComparison.OrdinalIgnoreCase))
            ?["AccountEndpoint=".Length..];
        if (!Uri.TryCreate(raw, UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            throw new InvalidOperationException($"{EmulatorVariable} must contain an http(s) AccountEndpoint.");
        if (!uri.IsLoopback)
            throw new InvalidOperationException($"{EmulatorVariable} may only target a loopback emulator. Refusing {uri.Host}.");
        return uri;
    }

    // Mirrors scripts/Initialize-Cosmos.ps1: card-directory (/id) and business-operations (/businessId, TTL enabled).
    static async Task EnsureSchema(CosmosClient client, string name)
    {
        var database = (await client.CreateDatabaseIfNotExistsAsync(name)).Database;
        await database.CreateContainerIfNotExistsAsync(new ContainerProperties("card-directory", "/id"));
        await database.CreateContainerIfNotExistsAsync(new ContainerProperties("business-operations", "/businessId") { DefaultTimeToLive = -1 });
    }
}
