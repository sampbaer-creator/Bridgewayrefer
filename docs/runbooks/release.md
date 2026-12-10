# Release, approval and rollback runbook

Use this procedure for every approved BridgeWay production release. The GitHub workflows run verification,
staging, and production promotion. Rehearse changes to the rollback procedure in staging.

## 1. One-time GitHub settings (owner action, not done by code)

These cannot be set from the repository. The workflows are written to work with them but do not apply them.

| Setting | Where | Value |
|---|---|---|
| Required status check on `main` | Settings > Branches > Branch protection rule for `main` | **`Verification gate`** (one check; it fails unless every blocking job passed). Select it after the first PR run, GitHub only lists checks that have run once. |
| Require a pull request, up-to-date branch, no force pushes, apply to administrators | same rule | all on |
| Required reviewers on production | Settings > Environments > `production` | the owner; deployment branches limited to `main` |
| Optional wait timer | same | 5 minutes gives a window to cancel |
| Secret scanning and push protection | Settings > Code security | enable if the plan includes it; the CI gitleaks job works regardless |

Use different people to dispatch and approve production. Disable self-review and administrator bypass.

## 2. What runs, and what blocks

Every pull request to `main`, every manual run, and every production deployment runs `.github/workflows/verify.yml`.

| Job | Blocks? | Fails when |
|---|---|---|
| Rollout scripts | yes | a shell script has a syntax error; the rollout or digest-deploy tests fail |
| API unit and integration tests | yes | any `dotnet test` failure |
| Security checks | yes | gate self-tests fail; gitleaks finds a secret in any commit or the tree; a NuGet package (direct or transitive) has a High/Critical advisory; an npm production dependency has a High/Critical advisory |
| Image scan (api) | yes | the built image has a fixable HIGH/CRITICAL vulnerability |
| Image scan (web) | yes | fixable High or Critical vulnerabilities or a failed scan |
| Web build and end-to-end tests | yes | build, encoding check or Playwright failure |
| Cosmos integration (emulator) | **no (advisory)** | not yet: see 6 |
| Verification gate | the required check | any blocking job failed, was cancelled, or was skipped |

`deploy-production.yml` then runs `verify` as a reusable workflow, and the `deploy` job needs it. A red verification
means no approval prompt and no deployment.

Why custom gate scripts exist: `dotnet list package --vulnerable` exits 0 even when it reports a High advisory, so a bare
CI step cannot fail. `scripts/ci/dotnet-vulnerability-gate.mjs` parses the report and fails closed. `tests/ci/gates-selftest.sh`
runs on every verification and proves the gates fail on vulnerable, malformed, expired-exception and seeded-secret input.

## 3. Production deployment flow

1. Commit and push approved changes on the release branch. Open or update the pull request and wait for the
   required **Verification gate** on its current head. Merge through the protected pull request when it passes.
2. Resolve both commit-SHA image tags from ACR. If absent, build from a clean export of the merged commit.
   Reuse previously scanned digests when a verified comparison shows all Docker build inputs are identical.
   Confirm that each new SHA tag resolves to the same digest before continuing.
3. Run [the staging procedure](staging.md) on `main` for the merged commit and both digests. Complete the
   sandbox checks and record the successful staging workflow run ID.
4. Dispatch the protected workflow with that run ID and the exact staged digests.

   ```powershell
   gh workflow run deploy-production.yml --ref main -f "staging_run_id=$StagingRunId" -f "staged_api_digest=$ApiDigest" -f "staged_web_digest=$WebDigest"
   ```

5. GitHub verifies the current `main` commit and confirms that the successful staging run produced both
   supplied digests. The release owner approves the production environment job. The workflow checks the
   commit-SHA tags again, scans both registry images, and runs `scripts/deploy-production.sh` by digest.
6. Confirm the production workflow succeeded. Verify the public site and `/health/cosmos` through the public
   domain and confirm the serving revisions match both promoted digests. If promotion fails, verify the
   previous revisions recovered. Roll back using section 4 when the promoted release fails its live checks.
7. Record the deployed commit, production workflow run, both active digests, and live health results.

Keep the existing environment-scoped OIDC identities and staging configuration between releases. Use the
protected workflow for production releases and keep secret values outside source control and release logs.

## 4. Rollback

The rollout retains previous revisions for rollback. Use `--all` to include stopped revisions, and keep the
previous verified API and web digests in the release record. Container Apps can purge older inactive revisions.

Roll back **both apps, API first**. The previous web revision needs its matching API revision running.

**Verify before relying on it (rehearse in staging):**

```bash
# 1. Identify the previous good pair (the previous deployment's job summary also lists the image digests).
az containerapp revision list --all -n "$API_APP" -g "$RESOURCE_GROUP" \
  --query "[].{name:name,created:properties.createdTime,active:properties.active,weight:properties.trafficWeight,image:properties.template.containers[0].image}" -o table
# 2. Label the previous revisions first. The 30-minute infrastructure watch stops old revisions that get no
#    traffic, but never a labelled one, so the label protects them while they start.
az containerapp revision label add -n "$API_APP" -g "$RESOURCE_GROUP" --revision "$PREVIOUS_API_REVISION" --label rollback --yes
az containerapp revision label add -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision "$PREVIOUS_WEB_REVISION" --label rollback --yes
# 3. Reactivate, wait until Healthy, then shift traffic. API first, then web.
az containerapp revision activate -n "$API_APP" -g "$RESOURCE_GROUP" --revision "$PREVIOUS_API_REVISION"
az containerapp ingress traffic set -n "$API_APP" -g "$RESOURCE_GROUP" --revision-weight "$PREVIOUS_API_REVISION=100"
az containerapp revision activate -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision "$PREVIOUS_WEB_REVISION"
az containerapp ingress traffic set -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision-weight "$PREVIOUS_WEB_REVISION=100"
# 4. Stop the bad revisions so they do not keep running (and, for the API, a second AlertWorker).
az containerapp revision deactivate -n "$API_APP" -g "$RESOURCE_GROUP" --revision "$BAD_API_REVISION"
az containerapp revision deactivate -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision "$BAD_WEB_REVISION"
# 5. Confirm.
curl --fail "$PUBLIC_ORIGIN/health/cosmos"   # revision field should be the previous API revision
RESOURCE_GROUP="$RESOURCE_GROUP" API_APP="$API_APP" WEB_APP="$WEB_APP" bash scripts/check-revisions.sh post
```

A rolled-back revision keeps the CPU, memory and scaling it was created with. If it predates the current
`infra/production-runtime.env`, the infrastructure watch reports the difference until the next deployment.

Data safety: there are no schema migrations, but rolling back application code does not roll back data written by the newer
version. Before any release that changes stored document shapes, confirm the previous version tolerates the new shape.
Stripe webhooks continue to be processed by whichever API revision is serving.

## 5. Image scan policy

Only vulnerabilities that already have a vendor fix are counted, so every failure has a remedy: rebuild to pick up the
patched base image, or update the dependency. A new fixable CVE in a base image can therefore turn a previously green
build red without a code change. Re-run after the base image republishes.

Both final runtime images must pass the enforced Trivy gate before release.

The pull request scan builds the image on the runner; the production scan inspects the exact ACR digest and is the
authoritative one. If scanning cannot complete (for example a registry rate limit), enforce mode fails closed after one
retry. The vulnerability database is cached daily and has an ECR mirror fallback to reduce that risk.

## 6. Cosmos integration job (advisory)

`tests/BridgeWay.Api.Tests/CosmosLiveTests.cs` exercises tenant isolation, transactional batches, concurrent rate limiting,
outbox leases and ETag conflicts. Set `BRIDGEWAY_LIVE_TESTS=1` only with a loopback emulator.
The CI job supplies `BRIDGEWAY_LIVE_COSMOS_EMULATOR_CONNECTION_STRING` and creates an isolated
test database. The test refuses a non-loopback target.

Known emulator constraints (Microsoft documentation): authentication is not enforced, custom indexing policies are only
partly supported, and bulk execution is unsupported. Batch and change feed are supported. The job is **not yet verified on a
hosted runner** (no Docker was available locally), so it is advisory. Promote it into the gate after 10 consecutive green runs
by adding `cosmos-integration` to the `needs` list of `verify-gate`.

## 7. Deployment prerequisites

Use multiple-revision mode, a production-environment deployment identity and monitored health.
Keep environment-specific configuration in the private release records.

## 8. Failure handling cheat sheet

| Symptom | First action |
|---|---|
| `Verification gate` red | open the failing job; fix forward. Do not bypass. |
| Security checks: gitleaks finding | treat as a real leak: rotate the credential, then remove it. Only allowlist a confirmed non-credential by exact fingerprint in `.gitleaksignore`. |
| Security checks: NuGet/npm advisory | update the package. If no fix exists, a time-boxed exception in a reviewed PR. |
| Image scan fails | rebuild (new base image) or update the dependency; see 5. |
| Deploy aborts "Tag ... now points at ..." | the tag moved after scanning; investigate who pushed it, then re-run. |
| Deploy fails after promotion | the script restores previous traffic automatically; confirm with the rollback `curl` above. |
| Approval prompt never appears | the `production` environment has no required reviewers, or verification failed. |
