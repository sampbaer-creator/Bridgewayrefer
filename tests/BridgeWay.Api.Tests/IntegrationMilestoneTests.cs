using BridgeWay.Api;
using Microsoft.Extensions.Logging.Abstractions;
using Newtonsoft.Json.Linq;
using Xunit;

public sealed class IntegrationMilestoneTests
{
    [Theory]
    [InlineData(3, 5000, 150)]
    [InlineData(1, 0, 0)]
    [InlineData(2, 4999, 99.98)]
    public void StripeMonthlyPricePersistsActualQuantity(int quantity, int unitCents, double total)
    {
        var subscription = StripeSubscription(quantity, unitCents);
        var business = new JObject();
        StripeBillingEndpoints.ApplySubscription(business, subscription, new Settings { StripePriceId = "price_sample" }, DateTimeOffset.UtcNow);
        var pricing = Assert.IsType<SubscriptionQuantity>(SubscriptionQuantity.FromBusiness(business));
        Assert.Equal(quantity, pricing.Quantity);
        Assert.Equal((decimal)total, pricing.MonthlyRecurringUsd);
    }

    [Fact]
    public void IncompleteSubscriptionsCannotBePresentedAsZeroRevenue()
    {
        var business = new JObject { ["monthlyPriceUsd"] = 50 };
        Assert.Null(SubscriptionQuantity.FromBusiness(business));
        var subscription = StripeSubscription(3, 5000);
        ((JObject)subscription["items"]!)["has_more"] = true;
        Assert.Null(SubscriptionQuantity.FromStripe(subscription));
        StripeBillingEndpoints.ApplySubscription(business, subscription, new Settings { StripePriceId = "price_sample" }, DateTimeOffset.UtcNow);
        Assert.Null(SubscriptionQuantity.FromBusiness(business));
    }

    [Fact]
    public void OfficeFiltersAreParameterizedAndMatchStatusCounts()
    {
        var rows = ReferralSearch.Build("business-synthetic", null, "New", null, null, null, false, office: "synthetic-office");
        var counts = ReferralSearch.BuildStatusCounts("business-synthetic", null, null, null, null, false, office: "synthetic-office");
        foreach (var query in new[] { rows, counts })
        {
            Assert.Contains("c.businessId = @business", query.QueryText);
            Assert.Contains("c.officeId = @office", query.QueryText);
            Assert.DoesNotContain("synthetic-office", query.QueryText);
            Assert.Contains(query.GetQueryParameters(), item => item.Name == "@office" && Equals(item.Value, "synthetic-office"));
        }
    }

    [Fact]
    public void LocalRateFallbackIsBoundedAndResetsPerHour()
    {
        var clock = new TestClock();
        var limit = new PublicRateLimiter(clock, NullLogger<PublicRateLimiter>.Instance);
        var hits = ParallelEnumerable.Range(0, 40).Count(_ => limit.AllowFallback("tenant", "key", 10, 429));
        Assert.Equal(10, hits);
        Assert.True(limit.AllowFallback("other-tenant", "key", 10, 429));
        for (var i = 0; i < 4094; i++) Assert.True(limit.AllowFallback("tenant", $"unique-{i}", 1, 429));
        Assert.False(limit.AllowFallback("tenant", "overflow", 1, 429));
        clock.Now = clock.Now.AddHours(1);
        Assert.True(limit.AllowFallback("tenant", "key", 1, 429));
    }

    [Theory]
    [InlineData(0, 0, 899, true)]
    [InlineData(0, 0, 900, false)]
    [InlineData(0, 3500, 3599, true)]
    [InlineData(0, 3599, 3600, false)]
    [InlineData(10, 9, 11, false)]
    public void SupportInspectionEnforcesBothDeadlines(long started, long last, long now, bool allowed) =>
        Assert.Equal(allowed, SupportAccess.IsCurrent(started, last, now));

    [Fact]
    public void ReferralRetriesRequireTheOriginalCardAndAnActualReferral()
    {
        var original = new JObject { ["type"] = "referral", ["doctorCode"] = "existing-card" };
        Assert.True(Endpoints.MatchesReferralRetry(original, "existing-card"));
        Assert.False(Endpoints.MatchesReferralRetry(original, "different-card"));
        original["isTest"] = true;
        Assert.False(Endpoints.MatchesReferralRetry(original, "existing-card"));
    }

    [Fact]
    public void MultiPeriodAnalyticsUsesOutcomeDateAndTheOfficeAtThatEvent()
    {
        var referral = new JObject
        {
            ["id"] = "ref-one", ["createdAt"] = "2025-12-30T15:00:00Z",
            ["status"] = "Completed", ["officeId"] = "office-one"
        };
        var completed = new JObject
        {
            ["referralId"] = "ref-one", ["status"] = "Completed",
            ["changedAt"] = "2026-01-01T18:00:00Z", ["officeId"] = "office-two"
        };
        var result = JObject.FromObject(MonthlyReport.Build([referral], [], [], "2026-01",
            DateTimeOffset.Parse("2026-01-21T12:00:00Z"), histories: [completed],
            receivingOffices: [new JObject { ["id"] = "office-two", ["name"] = "Office Two" }]));
        var periods = Assert.IsType<JObject>(result["periods"]);
        var monthOffice = Assert.Single(Assert.IsType<JArray>(periods["monthOffices"]));
        Assert.Equal("Office Two", monthOffice.Value<string>("name"));
        Assert.Equal(0, monthOffice.Value<int>("total"));
        Assert.Equal(1, monthOffice.Value<int>("outcomes"));
        var years = Assert.IsType<JArray>(periods["years"]);
        Assert.Equal(new[] { "2025", "2026" }, years.Select(item => item.Value<string>("label")));
    }

    static JObject StripeSubscription(int quantity, int unitCents) => new()
    {
        ["id"] = "sub_sample",
        ["status"] = "active",
        ["items"] = new JObject
        {
            ["data"] = new JArray(new JObject
            {
                ["quantity"] = quantity,
                ["price"] = new JObject
                {
                    ["id"] = "price_sample", ["currency"] = "usd", ["unit_amount"] = unitCents,
                    ["recurring"] = new JObject { ["interval"] = "month" }
                }
            })
        }
    };

    sealed class TestClock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = DateTimeOffset.UnixEpoch;
        public override DateTimeOffset GetUtcNow() => Now;
    }
}
