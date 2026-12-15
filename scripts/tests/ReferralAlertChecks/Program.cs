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

Console.WriteLine("Referral alert routing and retry checks passed.");

static void Equal<T>(string scenario, T expected, T actual)
{
    if (!EqualityComparer<T>.Default.Equals(expected, actual))
        throw new InvalidOperationException($"Referral alert check failed: {scenario}. Expected {expected}, got {actual}.");
}
