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
foreach (var (price, months) in new (int, int?)[] { (0, null), (-5, null), (51, null), (30, 0), (30, 37) })
{
    var rejected = false;
    try { SubscriptionDiscount.Create(50, price, months); } catch (ApiError) { rejected = true; }
    Equal($"rejects ${price} for {months} months", true, rejected);
}
var subscription = JObject.Parse("""{"metadata":{"discountCents":"2000"},"discounts":["di_1"],"items":{"data":[{"quantity":1,"price":{"currency":"usd","unit_amount":5000,"recurring":{"interval":"month"}}}]}}""");
Equal("discounted recurring amount", 30m, SubscriptionQuantity.FromStripe(subscription)!.MonthlyRecurringUsd);
subscription["discounts"] = new JArray();
Equal("full price once the discount ends", 50m, SubscriptionQuantity.FromStripe(subscription)!.MonthlyRecurringUsd);
Equal("saved discount", 30m, SubscriptionQuantity.FromBusiness(new JObject { ["billedLocations"] = 1, ["billingUnitAmountCents"] = 5000, ["billingDiscountCents"] = 2000 })!.MonthlyRecurringUsd);

Console.WriteLine("Referral alert routing, retry and customer discount checks passed.");

static void Equal<T>(string scenario, T expected, T actual)
{
    if (!EqualityComparer<T>.Default.Equals(expected, actual))
        throw new InvalidOperationException($"Referral alert check failed: {scenario}. Expected {expected}, got {actual}.");
}
