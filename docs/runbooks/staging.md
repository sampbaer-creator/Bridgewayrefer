# Staging preparation and release gates

The Bicep template creates a separate Container Apps environment, web and internal API, a serverless Cosmos account, a cookie key vault, runtime identities, and a staging deployment identity. It uses an existing registry for immutable image digests. Its registry module grants pull access only. The staging deployment identity can update the two staging apps and read images. It receives no production application or Cosmos data role.

The API requires Stripe test mode. Keep the alert worker disabled until an isolated SMTP capture service is approved and configured. Use synthetic email addresses, invite identities, customers, and referrals. Keep credentials and Azure resource identifiers in a private parameter file outside the repository. Use separate Microsoft and Google registrations and register the callback URLs on the staging hostname. Point the Stripe sandbox webhook at `/api/stripe/webhook` on that hostname.

## Local validation

```powershell
az bicep build --file infra/staging.bicep --stdout
az bicep build --file infra/monitoring.bicep --stdout
```

The monitoring module can also target an existing environment. An existing environment must route logs to Azure Monitor. The module prepares metrics and notification logs, and optionally enables a public health probe. Check the rollout and probes with synthetic traffic before enabling production monitoring. HTTP logs are omitted from the diagnostics settings because request paths may contain sensitive identifiers.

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

Confirm the OIDC subject matches this repository's token configuration for the GitHub `staging` environment. Create a staging environment with restricted deployment branches and set its `STAGING_*` variables and tenant/subscription variables. Build candidate images in an approved registry build context and record their source SHA.

```powershell
az acr build --registry $ApprovedRegistry --image "bridgeway-api:$CandidateSha" --file src/BridgeWay.Api/Dockerfile .
az acr build --registry $ApprovedRegistry --image "bridgeway-web:$CandidateSha" --file src/bridgeway-web/Dockerfile .
az acr repository show --name $ApprovedRegistry --image "bridgeway-api:$CandidateSha" --query digest --output tsv
az acr repository show --name $ApprovedRegistry --image "bridgeway-web:$CandidateSha" --query digest --output tsv
gh workflow run deploy-staging.yml --ref $ApprovedRef -f "api_digest=$ApiDigest" -f "web_digest=$WebDigest"
```

Record the staging workflow result and sandbox checks. Production promotion requires a separate manual dispatch on protected `main`, both staged digests matching that commit's registry tags, enforced image scans, and the approved production environment. Roll back using the previous verified revisions in the [release runbook](release.md).

The working estimate from the existing infrastructure review is $5?10/month for scale-to-zero staging and roughly $2/month for light monitoring, with a $25/month target. These are estimates for the planned usage, not measured staging costs. Confirm availability-test, alert, logging, egress, and registry costs before enabling them. Establish a $25 budget alert and review daily during the pilot. Scheduled probes can wake scaled-to-zero apps.

## Production identity rehearsal

`infra/deployment-identity.bicep` prepares a separate OIDC identity with permissions scoped to two Container Apps and image reads from the selected registry. It contains no Cosmos, identity administration or secret-listing grant. App write permissions can still change the workload, so the protected GitHub environment is essential. Rehearse normal and failed rollouts with these exact grants on staging before moving the production workflow to the new identity. Keep the previous identity and its permissions during the migration and rollback window.

## Founder approvals

- Confirm the old Azure DevOps trigger is disconnected. Require the GitHub Verification gate, review and protected updates for `main`. Configure production reviewers, block self-review and limit production deployments to `main`.
- Confirm secret scanning, push protection and Dependabot. Keep the current production deployment permission in place until a distinct least-privilege identity passes staging and a rollback rehearsal.
- Approve the isolated staging account, budget, provider registrations, founder alert mailbox and test email service. Verify ingress header handling in staging before supplying any trusted proxy addresses.
- Approve production monitoring, verify Storage clients support TLS 1.2, verify Key Vault recovery before enabling irreversible purge protection, and verify Cosmos clients use managed identity before disabling account keys. Rotate credentials with overlapping validity and documented rollback.
- Confirm Managed Calling billing units, migration exceptions and proration before any quantity changes. The quantity review remains read-only. Approve specific support write actions and who can elevate before enabling a write surface.
