# Staging setup (not in use)

> **There is no staging site today**, and `deploy-staging.yml` does not exist. Merging to `main` releases straight to production; see the [release runbook](release.md). This page keeps the design and commands in case staging is set up again, which adds monthly cost.

The Bicep template creates a separate Container Apps environment, web and internal API, a serverless Cosmos account, a cookie key vault, runtime identities, and a staging deployment identity. It uses an existing registry for immutable image digests. Its registry module grants pull access only. The staging deployment identity can update the two staging apps and read images. It receives no production application or Cosmos data role.

The API requires Stripe test mode. Keep the alert worker disabled until an isolated SMTP capture service is approved and configured. Use synthetic email addresses, invite identities, customers, and referrals. Keep credentials and Azure resource identifiers in a private parameter file outside the repository. Use separate Microsoft and Google registrations and register the callback URLs on the staging hostname. Point the Stripe sandbox webhook at `/api/stripe/webhook` on that hostname.

## Local validation

```powershell
az bicep build --file infra/staging.bicep --stdout
az bicep build --file infra/monitoring.bicep --stdout
```

The monitoring module can also target an existing environment. An existing environment must route logs to Azure Monitor. The module prepares metrics and notification logs, and optionally enables a public health probe. Check the rollout and probes with synthetic traffic before enabling production monitoring. HTTP logs are omitted from the diagnostics settings because request paths may contain sensitive identifiers.

## Reuse staging between releases

Check the existing staging apps, OIDC binding, workflow variables, and approved secret store before provisioning.
The staged apps retain their test-only provider configuration across digest updates. Resolve only missing or expired
configuration. Verify both apps and the synthetic isolation before dispatching the staging workflow on the merged commit.

## Commands for the approved staging window

Run these only after the founder approves provisioning and its incremental cost. Set the subscription explicitly and use names from the private parameter file.

```powershell
az account set --subscription $StagingSubscription
az provider register --namespace Microsoft.OperationalInsights --wait
az provider register --namespace Microsoft.Insights --wait
az group create --name $StagingGroup --location $StagingRegion
az deployment group what-if --resource-group $StagingGroup --template-file infra/staging.bicep --parameters "@$PrivateStagingParameters"
az deployment group create --resource-group $StagingGroup --template-file infra/staging.bicep --parameters "@$PrivateStagingParameters"
az identity federated-credential create --resource-group $StagingGroup --identity-name $StagingIdentity --name github-staging --issuer https://token.actions.githubusercontent.com --subject $VerifiedStagingOidcSubject --audiences api://AzureADTokenExchange
```

Confirm the OIDC subject matches this repository's token configuration for the GitHub `staging` environment. Create a staging environment with restricted deployment branches and set its `STAGING_*` variables and tenant/subscription variables. Build candidate images from the reviewed commit on protected main in an approved registry build context and record their source SHA.

```powershell
az acr build --registry $ApprovedRegistry --image "bridgeway-api:$CandidateSha" --file src/BridgeWay.Api/Dockerfile .
az acr build --registry $ApprovedRegistry --image "bridgeway-web:$CandidateSha" --file src/bridgeway-web/Dockerfile .
az acr repository show --name $ApprovedRegistry --image "bridgeway-api:$CandidateSha" --query digest --output tsv
az acr repository show --name $ApprovedRegistry --image "bridgeway-web:$CandidateSha" --query digest --output tsv
gh workflow run deploy-staging.yml --ref main -f "api_digest=$ApiDigest" -f "web_digest=$WebDigest"
```

Record the successful staging run ID and the sandbox checks for the same commit. Supply the run ID and both staged digests to production. Production promotion requires a separate manual dispatch on protected `main`, both staged digests matching that commit's registry tags, enforced image scans, and the approved production environment. Roll back using the previous verified revisions in the [release runbook](release.md).

The working estimate from the existing infrastructure review is $5?10/month for scale-to-zero staging and roughly $2/month for light monitoring, with a $25/month target. These are estimates for the planned usage, not measured staging costs. Confirm availability-test, alert, logging, egress, and registry costs before enabling them. Establish a $25 budget alert and review daily during the pilot. Scheduled probes can wake scaled-to-zero apps.

## Required sandbox evidence before promotion

Record pass/fail and the run ID without including credentials, referral contents or customer identifiers.

- Microsoft and Google sign-in with dedicated test identities. Check callback and session continuity, and confirm a different workspace cannot read or mutate synthetic tenant records.
- Assisted onboarding, walkthrough follow-up and direct signup. Check invite and onboarding email in the approved isolated sink, and verify dashboard access after Stripe test Checkout.
- Stripe test Checkout and signed webhooks for active, past-due and canceled states. Confirm quantity and billed amounts agree with Stripe and that a failed event is durably recorded or retried.
- Open a preprogrammed test NFC card and the equivalent printed legacy link. Submit and retry a synthetic referral and verify a single referral, its attribution, and delivery to the test email sink.
- Check ordinary staff and platform permissions, masked and audited tenant-scoped support access, and idle and absolute session expiration.
- Rehearse the API/web rollback as a pair, verify the restored API revision and public health, and deliver a synthetic alert to the approved mailbox.

## Production identity rehearsal

`infra/deployment-identity.bicep` prepares a separate OIDC identity with permissions scoped to two Container Apps and image reads from the selected registry. It contains no Cosmos, identity administration or secret-listing grant. App write permissions can still change the workload, so the protected GitHub environment is essential. Rehearse normal and failed rollouts with these exact grants on staging before moving the production workflow to the new identity. Keep the previous identity and its permissions during the migration and rollback window.

## Founder approvals

- Confirm the old Azure DevOps trigger is disconnected. Require the GitHub Verification gate, review and protected updates for `main`. Configure production reviewers, block self-review and limit production deployments to `main`.
- Confirm secret scanning, push protection and Dependabot. Keep the current production deployment permission in place until a distinct least-privilege identity passes staging and a rollback rehearsal.
- Approve the isolated staging account, budget, provider registrations, founder alert mailbox and test email service. Verify ingress header handling in staging before supplying any trusted proxy addresses.
- Approve production monitoring, verify Storage clients support TLS 1.2, verify Key Vault recovery before enabling irreversible purge protection, and verify Cosmos clients use managed identity before disabling account keys. Rotate credentials with overlapping validity and documented rollback.
- Confirm Managed Calling billing units, migration exceptions and proration before any quantity changes. The quantity review remains read-only. Approve specific support write actions and who can elevate before enabling a write surface.
