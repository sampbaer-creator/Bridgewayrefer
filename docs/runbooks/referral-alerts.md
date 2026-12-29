# Referral alert delivery

Every referral alert goes to the workspace's main alert email (Settings > Business profile). Per-office alert emails are no longer used; values saved earlier stay in the database but are ignored. The worker reads the current main email when it sends.

The API embeds a referral worker by default. The scheduled Container Apps Job can drain the same Cosmos queue independently. The job also respects the stored workspace billing mode. It sends through the Exchange mailbox described in [Exchange email](../exchange-email.md) and takes the app secret from Key Vault. Welcome emails for new customers use the same queue. With `includeWalkthrough=true`, the job also drains due platform walkthrough messages. No second job, public endpoint, or database is required.

## Staging verification

1. Build the API image for the candidate commit, resolve its digest, and deploy the candidate using the release runbook. Deploy the job from `infra/referral-alert-job.bicep` with the same digest, the staging Cosmos database and identity, and a test mailbox. Set `liveBilling=false` and `enableSchedule=false`. Use inboxes the release tester controls.
2. On the candidate API set `Bridgewayrefer__ReferralAlertsExternalWorker=true`. Create two receiving offices and issue a synthetic NFC card for each. Set a controlled inbox as the workspace alert email.
3. Submit synthetic referrals from both links. Repeat one request with the same submission ID and card. Verify there is one referral, initial history item, and queued alert for each original submission.
4. Set the staging API minimum replicas to zero and wait for zero running replicas. Start the job manually without calling the HTTP API. Check the job execution and Cosmos alert records, then verify the workspace inbox actually received an email for each referral. Provider acceptance alone does not prove inbox delivery.
5. In staging, exercise a provider failure with a disposable job configuration. Check that Cosmos records Retry and a future readyAt. Restore the working test credential. After the due time, run the job and verify the state changes to Accepted. Inspect the API replica count again during delivery.
6. Enable the schedule and repeat one submission while the embedded referral worker is disabled. Verify a scheduled job completes the alert and record elapsed time. Check job executions and Cosmos request usage for the chosen cadence. The default schedule is every two minutes.

## Rollout

Use the protected production workflow and its existing environment approvals. Set up the production job with the validated API image digest, production Cosmos settings, and the approved Key Vault app secret reference. Review job costs under the production budget before enabling recurring executions. Use the existing managed identity permissions for Cosmos, pulling the image, and reading the referenced secret.

Enable the external worker on the serving API only after the scheduled job passes the staging verification. The ETag claim lets both workers coexist during cutover. Keep job and API images on the same approved release digest.

The current release configuration requires one API replica. Do not change the production minimum or release checks until the combined job passes both NFC and walkthrough tests at zero API replicas. See [walkthrough staging checks](walkthrough-email.md).

To roll back, restore the API's embedded referral worker and confirm it can drain the Cosmos queue before disabling the job's schedule. Queued documents remain in Cosmos.
