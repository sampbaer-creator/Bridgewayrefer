using BridgeWay.Api;
using Newtonsoft.Json.Linq;
using static Check;

var settings = new Settings { AlertsEnabled = true };
var workspace = new JObject { ["alertEmail"] = "workspace@example.test" };
Equal("referrals go to the main email", "workspace@example.test", BusinessRules.ReferralAlertRecipient(settings, workspace));
Equal("no main email means no alert", "", BusinessRules.ReferralAlertRecipient(settings, new JObject()));
settings.AlertsEnabled = false;
Equal("disabled alerts", "", BusinessRules.ReferralAlertRecipient(settings, workspace));
Equal("first retry", ("Retry", 1060L), AlertWorker.FailureDisposition(1, 1000));
Equal("last retry", ("Retry", 4600L), AlertWorker.FailureDisposition(7, 1000));
Equal("exhausted", ("Failed", 0L), AlertWorker.FailureDisposition(8, 1000));

// The automatic reply to a walkthrough request.
var reply = WalkthroughEmails.ReceiptBody("Dana Reed", "Juniper <b>Dental</b>", "https://example.test");
Equal("reply greets the person by first name and names the business", true,
    reply.StartsWith("Hi Dana,", StringComparison.Ordinal) && reply.Contains("Juniper <b>Dental</b>", StringComparison.Ordinal));
Equal("a title is kept in the greeting", true, WalkthroughEmails.ReceiptBody("Dr. Reed", "Juniper", "https://example.test").StartsWith("Hi Dr. Reed,", StringComparison.Ordinal));
Equal("reply links to the demo", true, reply.Contains("\nhttps://example.test/demo\n", StringComparison.Ordinal));
Equal("reply links to the video", true, reply.Contains("\nhttps://example.test/how-it-works#watch\n", StringComparison.Ordinal));
var html = WalkthroughEmails.ReceiptHtml("<Dana>", "Juniper & Dental", "https://example.test");
Equal("HTML escapes user input", true, html.Contains("&lt;Dana&gt;") && html.Contains("Juniper &amp; Dental") && !html.Contains("<Dana>"));
Equal("picture links to the video", true, html.Contains("<a href=\"https://example.test/how-it-works#watch\"", StringComparison.Ordinal));
Equal("button opens the demo", true, html.Contains("<a href=\"https://example.test/demo\"", StringComparison.Ordinal));
Equal("without online setup, the button opens a ready-written email", true, html.Contains("<a href=\"mailto:support@bridgewayrefer.com?subject=Set%20up%20BridgeWay%20for%20Juniper%20%26%20Dental&amp;body=", StringComparison.Ordinal));
var (setupToken, setupTokenId) = OnboardingRules.NewToken();
var setupLink = SelfSetup.Link("https://example.test", Guid.Parse("6f9619ff-8b86-4d01-b42d-00cf4fc964ff"), setupToken);
Equal("setup button goes straight to setup", true, WalkthroughEmails.ReceiptHtml("Dana", "Juniper", "https://example.test", setupLink).Contains("<a href=\"https://example.test/onboard#request=6f9619ff-8b86-4d01-b42d-00cf4fc964ff&amp;token=" + setupToken + "\"", StringComparison.Ordinal));
Equal("plain text has the setup link", true, WalkthroughEmails.ReceiptBody("Dana", "Juniper", "https://example.test", setupLink).Contains("Start setup:\n" + setupLink + "\n", StringComparison.Ordinal));
Equal("a setup link always opens the same workspace", SelfSetup.BusinessId(setupToken), SelfSetup.BusinessId(setupToken));
Equal("each setup link has its own workspace", false, SelfSetup.BusinessId(setupToken) == SelfSetup.BusinessId(OnboardingRules.NewToken().Token));
var demoRequest = new JObject { ["type"] = "demo-request", ["setupTokenId"] = setupTokenId };
Equal("the emailed link opens its request", true, SelfSetup.Owns(demoRequest, setupTokenId));
Equal("another token does not", false, SelfSetup.Owns(demoRequest, OnboardingRules.NewToken().Id));
Equal("an older request has no setup link", false, SelfSetup.Owns(new JObject { ["type"] = "demo-request" }, setupTokenId));
var selling = new Settings { TenantId = "t", ClientId = "c", ClientSecret = "s", StripePriceId = "price_1", StripeWebhookSecret = "whsec_1", StripeSecretKey = "sk_live_x" };
Equal("online setup is open with live Stripe", true, SelfSetup.Available(selling));
selling.StripeSecretKey = "sk_test_x"; selling.AllowStripeTestMode = true;
Equal("test payments never open online setup to the public", false, SelfSetup.Available(selling));
selling.RequireStripeTestMode = true;
Equal("staging can test online setup", true, SelfSetup.Available(selling));
Equal("the logo and video picture are the only remote images", "https://example.test/brand-logo.png|https://example.test/photos/walkthrough-email-2026-12.jpg", string.Join("|", System.Text.RegularExpressions.Regex.Matches(html, "<img src=\"([^\"]*)\"").Select(m => m.Groups[1].Value)));
var receipt = new JObject { ["body"] = reply, ["htmlBody"] = html };
Equal("HTML and plain text alternatives", "multipart/alternative", WalkthroughEmails.MessageBody(receipt).ContentType.MimeType);
Equal("legacy queued notice stays plain text", "text/plain", WalkthroughEmails.MessageBody(new JObject { ["body"] = "New request" }).ContentType.MimeType);
Equal("recipient validation rejects multiple mailboxes", false, WalkthroughEmails.ValidContactEmail("one@example.com,two@example.com"));
Equal("recipient validation rejects control characters", false, WalkthroughEmails.ValidContactEmail("one@example.com\r\nBcc:bad@example.com"));
Equal("recipient validation accepts a work email", true, WalkthroughEmails.ValidContactEmail("dana@example.test"));
var owners = new Settings { WalkthroughNotifyEmails = ["one@example.test", " ONE@example.test ", "two@example.test", "invalid"] };
Equal("the test email also goes outside Microsoft 365", "sales@bridgewayrefer.com|bridgewayrefer@outlook.com", string.Join("|", MicrosoftMailbox.TestRecipients(new Settings())));
Equal("one notice per unique valid owner", "one@example.test|two@example.test", string.Join("|", WalkthroughEmails.NotificationRecipients(owners)));

Equal("walkthrough notices reach both team inboxes", "sales@bridgewayrefer.com|bridgewayrefer@outlook.com", string.Join("|", WalkthroughEmails.NotificationRecipients(new Settings())));

// Exchange sender.
var sender = new Settings();
Equal("email is off until the mailbox is set", false, sender.EmailDeliveryConfigured);
sender.ClientId = "app"; sender.ClientSecret = "test"; sender.MailTenantId = "tenant"; sender.MailboxUser = "mailbox@example.test";
Equal("email is on once the mailbox is set", true, sender.EmailDeliveryConfigured);
Equal("referral alerts honor the alert switch", false, sender.ReferralEmailConfigured);
var outgoing = new MimeKit.MimeMessage { Body = WalkthroughEmails.MessageBody(new JObject { ["body"] = "Hi Zo\u00eb", ["htmlBody"] = html + new string('x', 3000) }) };
outgoing.From.Add(MimeKit.MailboxAddress.Parse("someone-else@example.test")); outgoing.To.Add(MimeKit.MailboxAddress.Parse("dana@example.test"));
var wire = System.Text.Encoding.UTF8.GetString(await MicrosoftMailbox.Encode(outgoing, sender, default));
Equal("an unapproved sender is replaced with sales@", "\"BridgeWay Refer\" <sales@bridgewayrefer.com>", outgoing.From.ToString());
Equal("no line is over the 998-character limit", true, wire.Split('\n').All(line => line.Length <= 998));
Equal("accents are encoded", true, wire.All(char.IsAscii));
Equal("every line ends with CRLF, also on Linux", false, wire.Replace("\r\n", "").Contains('\n'));
var received = MimeKit.MimeMessage.Load(new MemoryStream(System.Text.Encoding.ASCII.GetBytes(wire)));
Equal("the design arrives unchanged", html.ReplaceLineEndings("\n") + new string('x', 3000), received.HtmlBody!.ReplaceLineEndings("\n").TrimEnd('\n'));

async Task<string> SentFrom(string address)
{
    var mail = new MimeKit.MimeMessage { Body = new MimeKit.TextPart("plain") { Text = "Hi" } };
    mail.From.Add(MimeKit.MailboxAddress.Parse(address)); mail.To.Add(MimeKit.MailboxAddress.Parse("dana@example.test"));
    await MicrosoftMailbox.Encode(mail, sender, default);
    return mail.From.ToString();
}
Equal("setup emails keep hello@", "\"BridgeWay Refer\" <hello@bridgewayrefer.com>", await SentFrom("hello@bridgewayrefer.com"));
Equal("walkthrough replies keep demo@", "\"BridgeWay Refer\" <demo@bridgewayrefer.com>", await SentFrom("demo@bridgewayrefer.com"));
Equal("welcome uses the setup address", "hello@bridgewayrefer.com", AlertWorker.SenderFor(sender, new JObject { ["id"] = WelcomeEmail.Id, ["kind"] = WelcomeEmail.Kind }));
Equal("walkthrough reply uses the demo address", "demo@bridgewayrefer.com", AlertWorker.SenderFor(sender, new JObject { ["id"] = "demo-request-1-receipt" }));
Equal("team notices use the main address", null, AlertWorker.SenderFor(sender, new JObject { ["id"] = "demo-request-1-notice-A" }));

// Welcome email.
Equal("welcome goes to the owner", "owner@example.test", WelcomeEmail.Recipient(new JObject { ["ownerEmail"] = " owner@example.test ", ["alertEmail"] = "desk@example.test" }));
Equal("welcome falls back to the main email", "desk@example.test", WelcomeEmail.Recipient(new JObject { ["alertEmail"] = "desk@example.test" }));
Equal("setup still works without an email", true, WelcomeEmail.Create(null!, sender, new JObject()) is null);
var welcomeBody = WelcomeEmail.Body("Dana", "Juniper Dental", "https://example.test");
Equal("welcome names the owner and business and links to sign-in", true, welcomeBody.StartsWith("Hi Dana,", StringComparison.Ordinal) && welcomeBody.Contains("Juniper Dental is set up", StringComparison.Ordinal) && welcomeBody.Contains("https://example.test/sign-in", StringComparison.Ordinal));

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
// Customer setup.
var setupBusiness = new JObject { ["ownerEmail"] = "owner@example.com" };
Equal("any account can start setup", true, OnboardingRules.OwnerMatches(setupBusiness, "google", "google-1"));
setupBusiness["ownerTenant"] = "google"; setupBusiness["ownerOid"] = "google-1";
Equal("the account that started can continue", true, OnboardingRules.OwnerMatches(setupBusiness, "google", "google-1"));
Equal("no other account can continue", false, OnboardingRules.OwnerMatches(setupBusiness, "google", "google-2"));
Equal("no other sign-in service can continue", false, OnboardingRules.OwnerMatches(setupBusiness, "other", "google-1"));
Equal("partner names are cleaned", "Dr. Lee|Smile Dental", string.Join("|", OnboardingRules.PartnerNames([" Dr. Lee ", "", "dr. lee", "Smile Dental"])));
Equal("the same partner keeps one ID", OnboardingRules.PartnerId("Dr. Lee"), OnboardingRules.PartnerId(" dr. lee"));
Equal("a partner left out later is removed", OnboardingRules.PartnerId("Dr. Lee"), string.Join("|", OnboardingRules.DroppedPartners(new JArray("Dr. Lee", "Smile Dental"), ["smile dental", "Canyon Ortho"])));
Equal("a first attempt removes nothing", 0, OnboardingRules.DroppedPartners(null, ["Smile Dental"]).Count);
var tooMany = false;
try { OnboardingRules.PartnerNames(Enumerable.Range(1, OnboardingRules.MaxPartners + 1).Select(i => "Partner " + i)); } catch (ApiError) { tooMany = true; }
Equal("too many partners are refused", true, tooMany);
var setupSettings = new Settings { PublicOrigin = "https://example.com" };
Equal("setup returns to setup after a failed sign-in", "/onboard?error=signin", OnboardingRules.SignInErrorPage(setupSettings, "https://example.com/onboard"));
Equal("other failures return to sign-in", "/sign-in?error=signin", OnboardingRules.SignInErrorPage(setupSettings, "https://example.com/staff"));
Equal("admin failures return to admin", "/admin?error=signin", OnboardingRules.SignInErrorPage(setupSettings, "https://example.com/admin"));
var progress = new JObject { ["onboardingStatus"] = OnboardingRules.AwaitingPayment, ["onboardingLinkExpiresAt"] = DateTimeOffset.UtcNow.AddDays(1).ToString("O") };
Equal("unopened link", "Waiting to start", OnboardingRules.DisplayStatus(progress, DateTimeOffset.UtcNow));
progress["onboardingOpenedAt"] = "x";
Equal("opened link", "Link opened", OnboardingRules.DisplayStatus(progress, DateTimeOffset.UtcNow));
Equal("expired link", "Link expired", OnboardingRules.DisplayStatus(progress, DateTimeOffset.UtcNow.AddDays(2)));
progress["onboardingLinkRequestedAt"] = "x";
Equal("requested link", "Asked for a new link", OnboardingRules.DisplayStatus(progress, DateTimeOffset.UtcNow.AddDays(2)));

// Sales access.
var seller = new JObject { ["type"] = "sales-access", ["state"] = "Pending", ["email"] = "seller@example.com", ["expiresAt"] = DateTimeOffset.UtcNow.AddDays(1).ToString("O") };
Equal("matching email can accept", true, SalesAccess.IsRedeemable(seller, "Seller@example.com", DateTimeOffset.UtcNow));
Equal("another email cannot accept", false, SalesAccess.IsRedeemable(seller, "other@example.com", DateTimeOffset.UtcNow));
Equal("expired link cannot be accepted", false, SalesAccess.IsRedeemable(seller, "seller@example.com", DateTimeOffset.UtcNow.AddDays(2)));
seller["tenant"] = "t"; seller["oid"] = "o";
Equal("a pending link grants nothing", false, SalesAccess.Grants(seller, "t", "o"));
seller["state"] = "Active";
Equal("the bound account has access", true, SalesAccess.Grants(seller, "t", "o"));
Equal("another account does not", false, SalesAccess.Grants(seller, "t", "x"));
Equal("an active link cannot be reused", false, SalesAccess.IsRedeemable(seller, "seller@example.com", DateTimeOffset.UtcNow));
seller["state"] = "Revoked";
Equal("removed access grants nothing", false, SalesAccess.Grants(seller, "t", "o"));

Equal("a platform admin manages any customer", true, SalesAccess.CanManage(null, "platform:a", new JObject { ["createdBy"] = "sales:o" }));
Equal("a salesperson manages their own customer", true, SalesAccess.CanManage(seller, "sales:o", new JObject { ["createdBy"] = "sales:o" }));
Equal("a salesperson cannot manage someone else's customer", false, SalesAccess.CanManage(seller, "sales:o", new JObject { ["createdBy"] = "sales:x" }));
Equal("a salesperson cannot manage a customer with no creator", false, SalesAccess.CanManage(seller, "sales:o", new JObject()));

// Changes to walkthrough requests.
var sent = DateTimeOffset.UtcNow.AddDays(-30);
JObject Lead() => new() { ["createdAt"] = sent.ToString("O"), ["name"] = "Ana", ["businessName"] = "Oak", ["email"] = "ana@example.com", ["phone"] = "555", ["ttl"] = WalkthroughRequests.KeepSeconds };
var lead = Lead();
WalkthroughRequests.Apply(lead, new WalkthroughRequestUpdate("e", Contacted: true), sent.AddDays(30));
Equal("marking contacted keeps the details", "Ana|Oak|ana@example.com|555|True", string.Join("|", lead["name"], lead["businessName"], lead["email"], lead["phone"], lead["contacted"]));
Equal("a change does not keep a request longer", 60 * 86400, lead.Value<int>("ttl"));
WalkthroughRequests.Apply(lead, new WalkthroughRequestUpdate("e", Name: " Ana Li ", Email: "Ana@Example.com", Phone: "", Notes: "Call\nTuesday", Contacted: false), sent.AddDays(30));
Equal("details are corrected", "Ana Li|ana@example.com||Call\nTuesday|False", string.Join("|", lead["name"], lead["email"], lead["phone"], lead["notes"], lead["contacted"]));
foreach (var bad in new WalkthroughRequestUpdate[] { new("e", Name: " "), new("e", BusinessName: new string('x', 121)), new("e", Email: "nope"), new("e", Phone: "1\n2"), new("e", Notes: new string('x', 1001)) })
{
    var refused = false;
    try { WalkthroughRequests.Apply(Lead(), bad, sent); } catch (ApiError) { refused = true; }
    Equal("a bad change is refused", true, refused);
}

AccessChecks.Rules();
await AccessChecks.Routes();
await AccessChecks.Session();

var subscription = JObject.Parse("""{"metadata":{"discountCents":"2000"},"discounts":["di_1"],"items":{"data":[{"quantity":1,"price":{"currency":"usd","unit_amount":5000,"recurring":{"interval":"month"}}}]}}""");
Equal("discounted recurring amount", 30m, SubscriptionQuantity.FromStripe(subscription)!.MonthlyRecurringUsd);
subscription["discounts"] = new JArray();
Equal("full price once the discount ends", 50m, SubscriptionQuantity.FromStripe(subscription)!.MonthlyRecurringUsd);
Equal("saved discount", 30m, SubscriptionQuantity.FromBusiness(new JObject { ["billedLocations"] = 1, ["billingUnitAmountCents"] = 5000, ["billingDiscountCents"] = 2000 })!.MonthlyRecurringUsd);

Console.WriteLine("Referral alert routing, retry and customer discount, setup and sales access checks passed.");
