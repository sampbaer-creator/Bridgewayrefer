using System.Net;
using System.Security.Claims;
using System.Text;
using System.Text.Encodings.Web;
using System.Text.RegularExpressions;
using BridgeWay.Api;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Newtonsoft.Json.Linq;
using static Check;

/// <summary>Who can sign in, for how long, and which routes each kind of account is refused.</summary>
static class AccessChecks
{
    const string Origin = "https://example.test";

    public static void Rules()
    {
        // Sign-in lasts at most 12 hours. Renewal moves IssuedUtc but keeps Items.
        var start = DateTimeOffset.UtcNow;
        var session = new AuthenticationProperties();
        Equal("a session with no start signs in again", true, SessionLimit.IsOver(session, start));
        SessionLimit.Start(session, start);
        session.IssuedUtc = start.AddHours(12);
        Equal("a session works before 12 hours", false, SessionLimit.IsOver(session, start.AddHours(11.9)));
        Equal("an active session still ends after 12 hours", true, SessionLimit.IsOver(session, start.AddHours(12.1)));

        // Public limits count visitors, not the web app.
        var web = IPAddress.Parse("10.0.0.4");
        Equal("the visitor is counted", "198.51.100.1", VisitorAddress.Network("198.51.100.1", web));
        Equal("one IPv6 network is one visitor", VisitorAddress.Network("2001:db8:1:2::1", web), VisitorAddress.Network("2001:db8:1:2:ffff::9", web));
        Equal("IPv6 networks are separate", false, VisitorAddress.Network("2001:db8:1:2::1", web) == VisitorAddress.Network("2001:db8:1:3::1", web));
        Equal("a bad address falls back to the connection", "10.0.0.4", VisitorAddress.Network("nonsense", web));

        // Removed members come back only with a newer invitation.
        var removed = new JObject { ["type"] = "membership", ["active"] = false, ["revokedAt"] = start.ToString("O") };
        JObject Invite(DateTimeOffset at) => new() { ["createdAt"] = at.ToString("O") };
        Equal("a new invitation restores a member", true, TenantAuthorization.CanRestore(removed, Invite(start.AddMinutes(1))));
        Equal("an older invitation does not", false, TenantAuthorization.CanRestore(removed, Invite(start.AddMinutes(-1))));
        Equal("stored dates compare the same way", true, TenantAuthorization.CanRestore(JObject.Parse(removed.ToString()), JObject.Parse(Invite(start.AddMinutes(1)).ToString())));
        removed.Remove("revokedAt");
        Equal("an unknown removal time is refused", false, TenantAuthorization.CanRestore(removed, Invite(start.AddMinutes(1))));

        var staff = new JObject { ["active"] = true, ["role"] = "Staff" };
        Equal("staff are not workspace admins", false, TenantAuthorization.HasRole(staff, "Admin"));
    }

    /// <summary>Calls every admin, staff and sales route, so a new route that misses its access check fails here.</summary>
    public static async Task Routes()
    {
        // The API needs no files from its source folder here.
        Environment.SetEnvironmentVariable("ASPNETCORE_TEST_CONTENTROOT_BRIDGEWAY_API", AppContext.BaseDirectory);
        await using var app = new Api();
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri(Origin) });
        var routes = app.Services.GetRequiredService<IEnumerable<EndpointDataSource>>().SelectMany(source => source.Endpoints).OfType<RouteEndpoint>()
            .SelectMany(route => (route.Metadata.GetMetadata<HttpMethodMetadata>()?.HttpMethods ?? []).Select(method => (Method: method, Path: "/" + route.RoutePattern.RawText!.TrimStart('/'))))
            .Where(route => route.Path.StartsWith("/api/admin") || route.Path.StartsWith("/api/staff") || route.Path.StartsWith("/api/sales")).Distinct().ToList();
        Equal("admin and staff routes were found", true, routes.Count(r => r.Path.StartsWith("/api/admin")) > 20 && routes.Count(r => r.Path.StartsWith("/api/staff")) > 20);

        foreach (var (method, path) in routes)
        {
            Equal($"signed out: {method} {path}", HttpStatusCode.Unauthorized, await Call(client, method, path, null));
            // Sales routes look the account up in storage, which these checks do not have.
            if (path.StartsWith("/api/admin") && !path.StartsWith("/api/admin/onboarding"))
                Equal($"not a platform admin: {method} {path}", HttpStatusCode.Forbidden, await Call(client, method, path, "someone-else"));
        }
        Console.WriteLine($"Checked access to {routes.Count} admin, staff and sales routes.");
    }

    /// <summary>Stays active through the real cookie handler, renewing along the way, until the limit ends the session.</summary>
    public static async Task Session()
    {
        var clock = new Clock();
        await using var app = new Api(clock);
        using var client = app.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false, BaseAddress = new Uri(Origin) });
        await client.GetAsync(SignInPath);
        // This account is not an admin, so 403 means signed in and 401 means signed out.
        var renewals = 0;
        for (clock.Now = clock.Now.AddMinutes(40); clock.Now - Clock.Start < SessionLimit.Maximum; clock.Now = clock.Now.AddMinutes(40))
        {
            using var active = await client.GetAsync("/api/admin/session");
            Equal($"signed in after {clock.Now - Clock.Start}", HttpStatusCode.Forbidden, active.StatusCode);
            if (active.Headers.Contains("Set-Cookie")) renewals++;
        }
        Equal("the session was renewed", true, renewals > 10);
        clock.Now = clock.Now.AddMinutes(1);
        Equal("an active session ends after 12 hours", HttpStatusCode.Unauthorized, (await client.GetAsync("/api/admin/session")).StatusCode);
    }

    static async Task<HttpStatusCode> Call(HttpClient client, string method, string path, string account)
    {
        var url = Regex.Replace(path, @"\{([^}]+)\}", match => match.Value.Contains(":guid") ? Guid.Empty.ToString() : "example");
        using var request = new HttpRequestMessage(new HttpMethod(method), url);
        request.Headers.Add("Origin", Origin);
        if (account is not null) request.Headers.Add(TestSignIn.Header, account);
        if (method != "GET") request.Content = new StringContent("{}", Encoding.UTF8, "application/json");
        using var response = await client.SendAsync(request);
        return response.StatusCode;
    }

    const string SignInPath = "/test-sign-in";

    sealed class Clock : TimeProvider
    {
        public static readonly DateTimeOffset Start = new(2030, 1, 1, 0, 0, 0, TimeSpan.Zero);
        public DateTimeOffset Now = Start;
        public override DateTimeOffset GetUtcNow() => Now;
    }

    sealed class SignInPage : IStartupFilter
    {
        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
        {
            app.Use(async (context, following) =>
            {
                if (context.Request.Path != SignInPath) { await following(context); return; }
                var identity = new ClaimsIdentity([new Claim("tid", Guid.Empty.ToString()), new Claim("oid", "someone-else")], CookieAuthenticationDefaults.AuthenticationScheme);
                await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));
            });
            next(app);
        };
    }

    /// <summary>With a clock, uses the real sign-in cookie at that time. Without one, a request header names the account.</summary>
    sealed class Api(TimeProvider clock = null) : WebApplicationFactory<Settings>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Bridgewayrefer:PublicOrigin", Origin);
            builder.UseSetting("Bridgewayrefer:AlertWorkerEnabled", "false");
            // Nothing listens here: a route that reaches storage fails instead of returning data.
            builder.UseSetting("Cosmos:Endpoint", "https://127.0.0.1:1/");
            builder.UseSetting("Cosmos:Key", Convert.ToBase64String(new byte[64]));
            builder.ConfigureLogging(logging => logging.ClearProviders());
            builder.ConfigureTestServices(services =>
            {
                if (clock is null)
                {
                    services.AddAuthentication(TestSignIn.Scheme).AddScheme<AuthenticationSchemeOptions, TestSignIn>(TestSignIn.Scheme, null);
                    return;
                }
                services.AddSingleton<IDataProtectionProvider>(new EphemeralDataProtectionProvider());
                services.AddSingleton<IStartupFilter, SignInPage>();
                services.Configure<CookieAuthenticationOptions>(CookieAuthenticationDefaults.AuthenticationScheme, options => options.TimeProvider = clock);
            });
        }
    }

    sealed class TestSignIn(IOptionsMonitor<AuthenticationSchemeOptions> options, ILoggerFactory logger, UrlEncoder encoder)
        : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        public new const string Scheme = "Test";
        public const string Header = "X-Test-Account";

        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            if (Request.Headers[Header].ToString() is not { Length: > 0 } account) return Task.FromResult(AuthenticateResult.NoResult());
            var identity = new ClaimsIdentity([new Claim("tid", Guid.Empty.ToString()), new Claim("oid", account)], Scheme);
            return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme)));
        }
    }
}
