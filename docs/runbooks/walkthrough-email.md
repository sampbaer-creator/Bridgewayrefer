# Walkthrough email release and verification

The public form saves its lead in the existing `bridgeway-platform` partition as a `demo-request`, separately from tenant NFC referrals. The transaction creates the lead, one receipt and one notice for each configured unique owner recipient. Both workers use the same Cosmos ETag claim, stable Message-ID and bounded exponential retry schedule. Provider acceptance is not proof of delivery; a crash after provider acceptance but before the Cosmos state write can still cause a duplicate (at-least-once delivery).

## Configuration

- New request notices go to `sales@bridgewayrefer.com` and `bridgewayrefer@outlook.com`. `Bridgewayrefer__WalkthroughNotifyEmails__0` (and `__1`) can override them; staging must use a controlled test inbox.
- The reply is sent by the Exchange Online mailbox as `demo@bridgewayrefer.com`, and team notices as `sales@bridgewayrefer.com`. See [Exchange email](../exchange-email.md) for the mailbox, app access and DNS.
- Verify that SPF, DKIM and DMARC pass and align in a real received message. Do not rely on the DNS records being present.
- For the scheduled job, keep staging isolated and manual first; set `includeWalkthrough=true`, use the same candidate API image digest, isolated Cosmos database and a test-only mailbox, and intentionally configure the approved test recipients. See the referral-alerts runbook.
- Do not reduce production minimum replicas or change release safeguards until the staging zero-replica and regression tests pass. Reuse the existing job schedule, not a second paid scheduler.
- The form includes a honeypot and durable hourly limits (5 per source address, 2 per normalized recipient, 60 globally), in addition to consent, validation and the submission UUID. The limits fail closed if Cosmos fails. If the trusted ingress collapses source IPs, review the existing forwarding setup and rate limits before increasing quotas. Cloudflare Turnstile is an optional additional control if abuse persists; do not enable a challenge without verified site/secret keys and a staging test.

## Staging acceptance checklist

1. Submit a synthetic request via the public form using an inbox controlled by the tester. Verify successful 202, one platform demo-request and two pending alerts.
2. Repeat the same submission UUID, including simultaneous requests. Verify no new lead or alert. Submit a filled honeypot and invalid email and verify no alert. Test the per-recipient and per-source limits.
3. With API at zero replicas, run the existing alert job manually. Verify both alerts become Accepted and the two controlled inboxes receive them, including the HTML and plain-text alternatives on the receipt. Verify reply routing.
4. Force a provider failure in isolated staging; check Retry and readyAt, restore credentials, then run after readyAt. Verify acceptance and inbox delivery without waking the API. Test an expired sending lease and verify concurrent workers claim at most once. Record the known post-acceptance crash duplicate limitation.
5. Repeat NFC referral routing, duplicate submission and failure/retry tests from the referral-alerts runbook. Confirm no patient information in referral email.
6. Record job run IDs, API replica count, synthetic message authentication results and incremental resource use. Only then enable the same job schedule in production through approved release procedures.

Rollback: turn off the job's walkthrough option, retain the API worker and its existing replica settings, and confirm pending messages drain. Do not delete queued lead or email documents.
