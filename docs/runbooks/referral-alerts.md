# Referral alert delivery

Workspace admins set each receiving office's alert email under Network → Receiving offices. A blank office email inherits the workspace alert email. The submission stores the referral ID and receiving office ID on the queued alert. The worker uses the current email for that office when sending. Existing queued referral alerts can recover the office through their matching referral ID.

The API embeds a referral worker by default. The scheduled Container Apps Job can drain the same Cosmos queue independently. The job also respects the stored workspace billing mode. It uses the existing branded Cloudflare email sender and takes its token from Key Vault. The job handles referral alerts by default. With `includeWalkthrough=true`, the same scheduled job also drains due platform walkthrough messages. No second job, public endpoint, or database is required.

## Staging verification

1. Build the API image for the candidate commit, resolve its digest, and deploy the candidate using the release runbook. Deploy the job from `infra/referral-alert-job.bicep` with the same digest, the staging Cosmos database and identity, and the sandbox provider token. Set `liveBilling=false` and `enableSchedule=false`. Use inboxes the release tester controls.
2. On the candidate API set `Bridgewayrefer__ReferralAlertsExternalWorker=true`. Create two receiving offices and issue a synthetic NFC card for each. Set a different controlled recipient for each office and a third controlled inbox as the workspace fallback.
3. Submit synthetic referrals from both links. Repeat one request with the same submission ID and card. Verify there is one referral, initial history item, and queued alert for each original submission. Confirm each queued alert has the matching office ID. Use the same staging test for an office with a blank override to exercise fallback.
4. Set the staging API minimum replicas to zero and wait for zero running replicas. Start the job manually without calling the HTTP API. Check the job execution and Cosmos alert records, then verify each controlled inbox actually received its office's email. Provider acceptance alone does not prove inbox delivery.
5. In staging, exercise a provider failure with a disposable job configuration. Check that Cosmos records Retry and a future readyAt. Restore the working test credential. After the due time, run the job and verify the state changes to Accepted. Inspect the API replica count again during delivery.
6. Enable the schedule and repeat one submission while the embedded referral worker is disabled. Verify a scheduled job completes the alert and record elapsed time. Check job executions and Cosmos request usage for the chosen cadence. The default schedule is every two minutes.

## Rollout

Use the protected production workflow and its existing environment approvals. Set up the production job with the validated API image digest, production Cosmos settings, and the approved Key Vault email token reference. Review job costs under the production budget before enabling recurring executions. Use the existing managed identity permissions for Cosmos, pulling the image, and reading the referenced secret.

Enable the external worker on the serving API only after the scheduled job passes the staging verification. The ETag claim lets both workers coexist during cutover. Keep job and API images on the same approved release digest.

The current release configuration requires one API replica. Do not change the production minimum or release checks until the combined job passes both NFC and walkthrough tests at zero API replicas. See [walkthrough staging checks](walkthrough-email.md).

To roll back, restore the API's embedded referral worker and confirm it can drain the Cosmos queue before disabling the job's schedule. Queued documents remain in Cosmos.
