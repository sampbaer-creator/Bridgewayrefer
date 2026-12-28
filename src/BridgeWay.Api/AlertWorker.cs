using System.Net;
using System.Security.Cryptography;
using System.Text;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Azure.Cosmos;
using MimeKit;
using Newtonsoft.Json.Linq;
namespace BridgeWay.Api;

public sealed class AlertWorker(IServiceScopeFactory scopes, Settings settings, ILogger<AlertWorker> logger, EmailDeliveryService email) : BackgroundService
{
    public const int MaximumAttempts = 8;

    public static (string State, long ReadyAt) FailureDisposition(int attempts, long now)
    {
        if (attempts >= MaximumAttempts) return ("Failed", 0);
        return ("Retry", now + Math.Min(3600, 60 * (1L << Math.Clamp(attempts - 1, 0, 6))));
    }

    public static JObject NewAlert(CosmosStore store, string id, JObject? referral = null)
    {
        var doc = store.Document("alert", id);
        doc["state"] = "Pending";
        doc["readyAt"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        doc["attempts"] = 0;
        if (referral is not null)
        {
            doc["referralId"] = referral.Value<string>("id");
            doc["officeId"] = referral.Value<string>("officeId");
        }
        return doc;
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!settings.AlertWorkerEnabled) return;
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(30));
        do
        {
            if (settings.ReferralEmailConfigured && !settings.ReferralAlertsExternalWorker)
            {
                try { await DeliverReferralsOnce(null, stoppingToken); }
                catch (Exception) when (!stoppingToken.IsCancellationRequested)
                { logger.LogWarning("Referral email pass failed; will retry."); }
            }
            if (settings.EmailDeliveryConfigured && !settings.PlatformAlertsExternalWorker)
            {
                try { await DeliverPlatformAlertsOnce(false, stoppingToken); }
                catch (Exception) when (!stoppingToken.IsCancellationRequested)
                { logger.LogWarning("Walkthrough email queue paused; will retry."); }
            }
        } while (await timer.WaitForNextTickAsync(stoppingToken));
    }

    public async Task DeliverReferralsOnce(bool? jobLiveBilling, CancellationToken ct)
    {
        await using var scope = scopes.CreateAsyncScope();
        var store = scope.ServiceProvider.GetRequiredService<CosmosStore>();
        var queues = await store.WorkspacesWithDueReferralAlerts(DateTimeOffset.UtcNow.ToUnixTimeSeconds(), ct);
        var failed = false;
        foreach (var queue in queues)
        {
            ct.ThrowIfCancellationRequested();
            if (queue.Value<string>("businessId") is not { Length: > 0 } businessId) continue;
            try
            {
                var business = await store.Business(businessId, ct);
                if (business is null || BusinessRules.IsArchived(business)) continue;
                var matchesBilling = jobLiveBilling.HasValue
                    ? business.Value<bool?>("billingLiveMode") is not bool live || live == jobLiveBilling.Value
                    : BusinessRules.BillingModeMatches(settings, business);
                if (matchesBilling) await SendPending(businessId, business, ct);
            }
            catch (Exception) when (!ct.IsCancellationRequested)
            {
                failed = true;
                logger.LogWarning("Email worker could not process a workspace; sensitive details suppressed.");
            }
        }
        if (failed) throw new InvalidOperationException("One or more referral email queues could not be processed.");
    }

    public Task DeliverPlatformAlertsOnce(bool cloudflareOnly, CancellationToken ct) =>
        SendPending(CosmosStore.PlatformPartition, null, ct, cloudflareOnly);

    public static string PlatformSender(Settings settings, JObject alert) =>
        alert.Value<string>("from") ?? (settings.SmtpConfigured ? settings.SmtpUsername : settings.WalkthroughFromAddress);

    public static bool CanDeliverPlatformAlertViaCloudflare(Settings settings, JObject alert) =>
        settings.CloudflareEmailSendingConfigured && settings.IsCloudflareSender(PlatformSender(settings, alert));

    async Task<string> ResolveRecipient(CosmosStore store, JObject alert, JObject business, CancellationToken ct)
    {
        var officeId = alert.Value<string>("officeId");
        if (officeId is null && alert.Value<string>("id") is { } id && id.StartsWith("alert-", StringComparison.Ordinal)
            && Guid.TryParseExact(id[6..], "D", out var submissionId))
        {
            // Alerts queued by older revisions have the same submission ID but no explicit routing fields.
            var referral = await store.Read("ref-" + submissionId, ct);
            if (referral?.Value<string>("type") == "referral") officeId = referral.Value<string>("officeId");
        }
        var office = officeId is { Length: > 0 } ? await store.Read(officeId, ct) : null;
        return BusinessRules.ReferralAlertRecipient(settings, business, office);
    }

    async Task SendPending(string businessId, JObject? business, CancellationToken ct, bool platformCloudflareOnly = false)
    {
        await using var scope = scopes.CreateAsyncScope();
        var store = scope.ServiceProvider.GetRequiredService<CosmosStore>();
        store.UseBusiness(businessId);
        var now = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var partitionKey = new PartitionKey(businessId);
        var candidates = await store.DueAlerts(businessId, now, ct);
        var unsupportedSender = false;
        foreach (var doc in candidates)
        {
            // An opt-in Cloudflare-only job must never claim mail that requires the existing SMTP path.
            if (platformCloudflareOnly && !CanDeliverPlatformAlertViaCloudflare(settings, doc))
            {
                unsupportedSender = true;
                logger.LogWarning("Platform alert requires the embedded sender; left queued without changing its attempts.");
                continue;
            }
            var id = doc.Value<string>("id")!;
            doc["sendingRevision"] = Environment.GetEnvironmentVariable("CONTAINER_APP_REVISION") ?? "local"; doc["sendingAt"] = DateTimeOffset.UtcNow.ToString("O");
            doc["state"] = "Sending"; doc["readyAt"] = DateTimeOffset.UtcNow.ToUnixTimeSeconds() + 300; doc["attempts"] = doc.Value<int>("attempts") + 1;
            ItemResponse<JObject> claim;
            try { claim = await store.Operations.ReplaceItemAsync(doc, id, partitionKey, new ItemRequestOptions { IfMatchEtag = doc.Value<string>("_etag") }, ct); }
            catch (CosmosException e) when (e.StatusCode is HttpStatusCode.PreconditionFailed or HttpStatusCode.NotFound) { continue; }
            try
            {
                var message = new MimeMessage();
                // Resolve the sender before parsing it: Cloudflare-only deployments may have no SMTP username.
                var fromAddress = businessId == CosmosStore.PlatformPartition
                    ? PlatformSender(settings, doc)
                    : settings.ReferralFromAddress;
                message.From.Add(new MailboxAddress("BridgeWay Refer", fromAddress));
                var recipient = business is null ? doc.Value<string>("recipient") ?? "" : await ResolveRecipient(store, doc, business, ct);
                if (recipient.Length == 0) throw new InvalidOperationException("No alert recipient is configured.");
                message.To.Add(MailboxAddress.Parse(recipient));
                message.Subject = "New referral received - Bridgewayrefer";
                message.MessageId = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(businessId + ":" + id))) + "@" + new Uri(settings.PublicOrigin).Host;
                message.Body = new TextPart("plain") { Text = "A new referral is waiting in your secure office dashboard.\n\nSign in to review it:\n" + settings.PublicOrigin + "/sign-in\n\nPatient details are available only in the dashboard." };
                if (businessId == CosmosStore.PlatformPartition)
                {
                    message.Subject = doc.Value<string>("subject")!;
                    message.Body = new TextPart("plain") { Text = doc.Value<string>("body")! };
                    if (doc.Value<string>("replyTo") is string replyTo) message.ReplyTo.Add(MailboxAddress.Parse(replyTo));
                }
                await email.Send(message, ct);
                doc["state"] = "Accepted"; doc["acceptedAt"] = DateTimeOffset.UtcNow.ToString("O"); doc["readyAt"] = 0;
            }
            catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
            catch (Exception error)
            {
                doc["lastFailureKind"] = error.GetType().Name; doc["lastFailureAt"] = DateTimeOffset.UtcNow.ToString("O");
                var disposition = FailureDisposition(doc.Value<int>("attempts"), DateTimeOffset.UtcNow.ToUnixTimeSeconds());
                logger.LogWarning("Email delivery failed ({State}); sensitive details suppressed.", disposition.State);
                if (disposition.State == "Failed") logger.LogWarning("BridgeWayNotificationExhausted");
                doc["state"] = disposition.State; doc["readyAt"] = disposition.ReadyAt;
            }
            // Delivery is at-least-once: retry the final write briefly so a transient Cosmos error after SMTP acceptance does not cause a re-send.
            for (var write = 0; write < 3; write++)
            {
                try { await store.Operations.ReplaceItemAsync(doc, id, partitionKey, new ItemRequestOptions { IfMatchEtag = claim.ETag }, ct); break; }
                catch (CosmosException e) when (e.StatusCode is HttpStatusCode.PreconditionFailed or HttpStatusCode.NotFound) { break; }
                catch (CosmosException) when (write < 2) { await Task.Delay(TimeSpan.FromSeconds(1 << write), ct); }
                catch (CosmosException) { logger.LogWarning("Email state write failed after delivery; the alert may be re-sent."); }
            }
        }
        if (unsupportedSender) throw new InvalidOperationException("One or more platform alerts need the embedded email sender.");
    }
    internal static async Task SendSmtp(Settings settings, MimeMessage message, CancellationToken ct)
    {
        using var smtp = new SmtpClient { Timeout = 20000 };
        await smtp.ConnectAsync(settings.SmtpHost, settings.SmtpPort, settings.SmtpPort == 465 ? SecureSocketOptions.SslOnConnect : SecureSocketOptions.StartTls, ct);
        await smtp.AuthenticateAsync(settings.SmtpUsername, settings.SmtpPassword, ct);
        await smtp.SendAsync(message, ct); await smtp.DisconnectAsync(true, ct);
    }
}
