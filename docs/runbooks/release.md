# Release, approval and rollback runbook

Status: prepared locally in Phase B1. Nothing here is active until the branch is reviewed, pushed and merged, and the
owner applies the GitHub settings in section 1. Commands marked **verify before relying on it** have not yet been run
against live Azure and must be rehearsed in staging (Phase B2) first.

## 1. One-time GitHub settings (owner action, not done by code)

These cannot be set from the repository. The workflows are written to work with them but do not apply them.

| Setting | Where | Value |
|---|---|---|
| Required status check on `main` | Settings > Branches > Branch protection rule for `main` | **`Verification gate`** (one check; it fails unless every blocking job passed). Select it after the first PR run, GitHub only lists checks that have run once. |
| Require a pull request, up-to-date branch, no force pushes, apply to administrators | same rule | all on, with zero required PR approvals while there is one owner |
| Required reviewers on production | Settings > Environments > `production` | the owner; deployment branches limited to `main`; Prevent self-review off; administrator bypass off |
| Optional wait timer | same | 5 minutes gives a window to cancel |
| Secret scanning and push protection | Settings > Code security | enable if the plan includes it; the CI gitleaks job works regardless |

The sole owner can dispatch and manually approve the production job after verification. In the workflow run, select **Review deployments**, select **production**, then choose **Approve and deploy**. Keep administrator bypass disabled.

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

1. After verification and approval of the commit, dispatch `deploy-production.yml` manually on `main`.
2. `verify` runs the full gate.
3. The `deploy` job waits for approval in the `production` environment, then:
   1. checks the commit is still the latest on `main`;
   2. signs in to Azure with the existing environment-scoped OIDC credential;
   3. resolves existing commit-SHA tags in ACR and checks both against the approved staging digests;
   4. records both verified digests in the job summary;
   5. enforces the vulnerability gate against both digests;
   6. runs `scripts/deploy-production.sh` with the digests.
4. The script deploys **by digest**, re-checks that the SHA tag still points at the scanned digest, confirms each candidate
   revision reports that exact image, smoke-tests the candidate pair, promotes, smoke-tests the public site, and retires
   old revisions. Any failure before promotion deactivates the candidates and leaves traffic untouched; any failure after
   promotion restores the previous traffic weights.

Use the digest-based workflow for this release. The tag-based legacy path does not produce the same verification record.

Run [the staging procedure](staging.md) first and retain the successful staging run and both image digests.

## 4. Rollback

The rollout retains previous revisions for rollback. Use `--all` to include stopped revisions, and keep the
previous verified API and web digests in the release record. Container Apps can purge older inactive revisions.

Roll back **both apps, API first**. The previous web revision needs its matching API revision running.

**Verify before relying on it (rehearse in staging):**

```bash
# 1. Identify the previous good pair (the previous deployment's job summary also lists the image digests).
az containerapp revision list --all -n "$API_APP" -g "$RESOURCE_GROUP" \
  --query "[].{name:name,created:properties.createdTime,active:properties.active,weight:properties.trafficWeight,image:properties.template.containers[0].image}" -o table
# 2. Reactivate, wait until Healthy, then shift traffic. API first, then web.
az containerapp revision activate -n "$API_APP" -g "$RESOURCE_GROUP" --revision "$PREVIOUS_API_REVISION"
az containerapp ingress traffic set -n "$API_APP" -g "$RESOURCE_GROUP" --revision-weight "$PREVIOUS_API_REVISION=100"
az containerapp revision activate -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision "$PREVIOUS_WEB_REVISION"
az containerapp ingress traffic set -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision-weight "$PREVIOUS_WEB_REVISION=100"
# 3. Confirm.
curl --fail "$PUBLIC_ORIGIN/health/cosmos"   # revision field should be the previous API revision
```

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
