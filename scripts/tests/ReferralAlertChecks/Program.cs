using BridgeWay.Api;
using Newtonsoft.Json.Linq;

var settings = new Settings { AlertsEnabled = true };
var workspace = new JObject { ["alertEmail"] = "workspace@example.test" };
var north = new JObject { ["type"] = "office", ["alertEmail"] = "north@example.test" };
var south = new JObject { ["type"] = "office", ["alertEmail"] = "south@example.test" };

Equal("north inbox", "north@example.test", BusinessRules.ReferralAlertRecipient(settings, workspace, north));
Equal("south inbox", "south@example.test", BusinessRules.ReferralAlertRecipient(settings, workspace, south));
Equal("office-only inbox", "south@example.test", BusinessRules.ReferralAlertRecipient(settings, new JObject(), south));
Equal("legacy fallback", "workspace@example.test", BusinessRules.ReferralAlertRecipient(settings, workspace));
south["alertEmail"] = " ";
Equal("blank office fallback", "workspace@example.test", BusinessRules.ReferralAlertRecipient(settings, workspace, south));
north["type"] = "partner";
Equal("non-office record cannot route email", "workspace@example.test", BusinessRules.ReferralAlertRecipient(settings, workspace, north));
settings.AlertsEnabled = false;
Equal("disabled alerts", "", BusinessRules.ReferralAlertRecipient(settings, workspace, north));
Equal("first retry", ("Retry", 1060L), AlertWorker.FailureDisposition(1, 1000));
Equal("last retry", ("Retry", 4600L), AlertWorker.FailureDisposition(7, 1000));
Equal("exhausted", ("Failed", 0L), AlertWorker.FailureDisposition(8, 1000));

// Customer discounts on setup links.
Equal("normal price is not a discount", null, SubscriptionDiscount.Create(50, 50, null));
Equal("blank price is not a discount", null, SubscriptionDiscount.Create(50, null, 6));
Equal("$30 takes $20 off", 2000, SubscriptionDiscount.Create(50, 30, null)!.AmountOffCents);
Equal("ongoing label", "$30/month", SubscriptionDiscount.Create(50, 30, null)!.Label);
Equal("limited label", "$30/month for the first 6 months, then $50/month", SubscriptionDiscount.Create(50, 30, 6)!.Label);
foreach (var (price, months) in new (int, int?)[] { (-1, null), (0, 37), (51, null), (30, 0), (30, 37) })
{
    var rejected = false;
    try { SubscriptionDiscount.Create(50, price, months); } catch (ApiError) { rejected = true; }
    Equal($"rejects ${price} for {months} months", true, rejected);
}
Equal("free with no end", true, SubscriptionDiscount.Create(50, 0, null)!.IsFree);
Equal("free label", "Free", SubscriptionDiscount.Create(50, 0, null)!.Label);
Equal("free months still use Stripe", false, SubscriptionDiscount.Create(50, 0, 3)!.IsFree);
Equal("free months label", "Free for the first 3 months, then $50/month", SubscriptionDiscount.Create(50, 0, 3)!.Label);
Equal("saved free price", true, SubscriptionDiscount.FromBusiness(new JObject { ["discountedMonthlyUsd"] = 0 }, 50)!.IsFree);
JObject PendingWorkspace() => new() { ["businessId"] = "biz-1", ["adminOnboarding"] = true, ["onboardingStatus"] = OnboardingRules.AwaitingPayment, ["onboardingPlan"] = "workspace", ["billingStatus"] = "not_configured", ["ownerTenant"] = "t", ["ownerOid"] = "o" };
var unpaid = PendingWorkspace(); OnboardingRules.ApplyActivation(unpaid, new JObject(), null!, DateTimeOffset.UtcNow);
Equal("an unpaid workspace stays closed", true, OnboardingRules.IsPending(unpaid));
var freeWorkspace = PendingWorkspace(); OnboardingRules.ApplyActivation(freeWorkspace, new JObject(), null!, DateTimeOffset.UtcNow, free: true);
Equal("a free workspace opens", false, OnboardingRules.IsPending(freeWorkspace));
// Sales access.
var seller = new JObject { ["type"] = "sales-access", ["state"] = "Pending", ["email"] = "seller@example.com", ["minPriceUsd"] = 30, ["expiresAt"] = DateTimeOffset.UtcNow.AddDays(1).ToString("O") };
Equal("matching email can accept", true, SalesAccess.IsRedeemable(seller, "Seller@example.com", DateTimeOffset.UtcNow));
Equal("another email cannot accept", false, SalesAccess.IsRedeemable(seller, "other@example.com", DateTimeOffset.UtcNow));
Equal("expired link cannot be accepted", false, SalesAccess.IsRedeemable(seller, "seller@example.com", DateTimeOffset.UtcNow.AddDays(2)));
seller["tenant"] = "t"; seller["oid"] = "o";
Equal("a pending link grants nothing", false, SalesAccess.Grants(seller, "t", "o"));
seller["state"] = "Active";
Equal("the bound account has access", true, SalesAccess.Grants(seller, "t", "o"));
Equal("another account does not", false, SalesAccess.Grants(seller, "t", "x"));
Equal("an active link cannot be reused", false, SalesAccess.IsRedeemable(seller, "seller@example.com", DateTimeOffset.UtcNow));
bool PriceAllowed(string plan, int list, int? price) { try { SalesAccess.RequirePrice(seller, plan, list, price); return true; } catch (ApiError) { return false; } }
Equal("normal price allowed", true, PriceAllowed("workspace", 50, null));
Equal("lowest price allowed", true, PriceAllowed("workspace", 50, 30));
Equal("below the lowest price refused", false, PriceAllowed("workspace", 50, 29));
Equal("free refused", false, PriceAllowed("workspace", 50, 0));
Equal("other plans cannot be discounted", false, PriceAllowed("managed-calling", 400, 399));
seller["state"] = "Revoked";
Equal("removed access grants nothing", false, SalesAccess.Grants(seller, "t", "o"));

var subscription = JObject.Parse("""{"metadata":{"discountCents":"2000"},"discounts":["di_1"],"items":{"data":[{"quantity":1,"price":{"currency":"usd","unit_amount":5000,"recurring":{"interval":"month"}}}]}}""");
Equal("discounted recurring amount", 30m, SubscriptionQuantity.FromStripe(subscription)!.MonthlyRecurringUsd);
subscription["discounts"] = new JArray();
Equal("full price once the discount ends", 50m, SubscriptionQuantity.FromStripe(subscription)!.MonthlyRecurringUsd);
Equal("saved discount", 30m, SubscriptionQuantity.FromBusiness(new JObject { ["billedLocations"] = 1, ["billingUnitAmountCents"] = 5000, ["billingDiscountCents"] = 2000 })!.MonthlyRecurringUsd);

Console.WriteLine("Referral alert routing, retry and customer discount and sales access checks passed.");

static void Equal<T>(string scenario, T expected, T actual)
{
    if (!EqualityComparer<T>.Default.Equals(expected, actual))
        throw new InvalidOperationException($"Referral alert check failed: {scenario}. Expected {expected}, got {actual}.");
}
