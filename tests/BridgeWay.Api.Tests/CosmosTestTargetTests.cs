using Xunit;

/// <summary>The emulator escape hatch must never let an account key reach a real Cosmos account.</summary>
public class CosmosTestTargetTests
{
    const string Key = "AccountKey=dGVzdC1rZXktbm90LWEtcmVhbC1zZWNyZXQ=";

    [Theory]
    [InlineData("http://localhost:8081/")]
    [InlineData("https://localhost:8081/")]
    [InlineData("http://127.0.0.1:8081/")]
    [InlineData("http://[::1]:8081/")]
    public void LoopbackEmulatorEndpointsAreAccepted(string endpoint) =>
        Assert.True(CosmosTestTarget.EmulatorEndpoint($"AccountEndpoint={endpoint};{Key};").IsLoopback);

    [Theory]
    [InlineData("https://example.documents.azure.com:443/")]
    [InlineData("https://example2.documents.azure.com/")]
    [InlineData("http://localhost.evil.example:8081/")]
    [InlineData("http://127.0.0.1.evil.example:8081/")]
    [InlineData("http://localhost@evil.example:8081/")]
    [InlineData("http://10.0.0.5:8081/")]
    public void NonLoopbackEndpointsAreRefused(string endpoint)
    {
        var error = Assert.Throws<InvalidOperationException>(() => CosmosTestTarget.EmulatorEndpoint($"AccountEndpoint={endpoint};{Key};"));
        Assert.Contains("loopback", error.Message);
    }

    static Func<string, string?> Env(params (string Name, string Value)[] values) => name => values.FirstOrDefault(v => v.Name == name).Value;

    [Fact]
    public void AnEmulatorIsRequiredEvenIfOldCloudOptInIsSet()
    {
        Assert.Throws<InvalidOperationException>(() => CosmosTestTarget.Decide(Env()));
        Assert.Throws<InvalidOperationException>(() => CosmosTestTarget.Decide(Env(("BRIDGEWAY_LIVE_COSMOS_ALLOW_SHARED_ACCOUNT", "1"))));
    }

    [Fact]
    public void EmulatorUsesAnIsolatedDatabase()
    {
        var plan = CosmosTestTarget.Decide(Env((CosmosTestTarget.EmulatorVariable, $"AccountEndpoint=http://localhost:8081/;{Key};")));
        Assert.Equal("bridgeway-ci", plan.Database);
    }

    [Theory]
    [InlineData("")]
    [InlineData("AccountKey=abc;")]
    [InlineData("AccountEndpoint=not a url;AccountKey=abc;")]
    [InlineData("AccountEndpoint=ftp://localhost/;AccountKey=abc;")]
    public void MalformedConnectionStringsAreRefused(string connection) =>
        Assert.Throws<InvalidOperationException>(() => CosmosTestTarget.EmulatorEndpoint(connection));
}
