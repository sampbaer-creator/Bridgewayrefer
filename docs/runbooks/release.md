# Release and rollback runbook

Merging to `main` releases to production automatically. There is no staging site and no approval step.

## 1. GitHub settings

| Setting | Value |
|---|---|
| Branch protection on `main` | pull request required, branch up to date, **Verification gate** required |
| `production` environment | only `main` can deploy; no required reviewers |
| `production` variable `AZURE_CLIENT_ID` | the `bridgeway-azure` managed identity. Do not use the customer sign-in app for deployments. |
| `revision-watch` environment | has its own read-only identity and the `APPROVED_CALLER_IDS` list |

## 2. What the pull request checks

`.github/workflows/verify.yml` runs one job, the **Verification gate**:

- secret scan of the full history and the working tree
- design rules, garbled text and visitor address tests
- web app build
- API checks: referral alerts, discounts, sign-in limits, and access to every admin and staff route

It does not test signed-in pages, real sign-in, payments, email delivery or database writes.

## 3. Production deployment flow

1. Check that no **Deploy production** run is in progress, then merge the pull request.
2. The workflow first compares live settings with `infra/production-baseline.json` and stops if they differ.
   For an intended change, update Azure first, then merge the matching file.
3. It builds both images, scans the exact images it will release, and starts them with no traffic.
4. It moves traffic after the new versions pass their health checks, and stops the old versions.
5. It compares the settings again.
6. Check the public site and `/health/cosmos`.

A push that changes only `README.md` or `CHANGELOG.md` does not deploy. Other documentation changes do.
Merge one pull request at a time: a newer commit on `main` stops an older deploy that has not started its rollout.

A run can still be red after a good release if the last checks fail. Read which step failed before rolling back.

## 4. Rollback

The rollout retains previous revisions for rollback. Use `--all` to include stopped revisions, and keep the
previous verified API and web digests in the release record. Container Apps can purge older inactive revisions.

Roll back **both apps, API first**. The previous web revision needs its matching API revision running.

**Steps:**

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

If scanning cannot complete (for example a registry rate limit), enforce mode fails closed after one
retry. The vulnerability database is cached daily and has an ECR mirror fallback to reduce that risk.

## 6. Deployment prerequisites

Use multiple-revision mode, a production-environment deployment identity and monitored health.
Keep environment-specific configuration in the private release records.

## 7. Failure handling cheat sheet

| Symptom | First action |
|---|---|
| `Verification gate` red | open the failing job; fix forward. Do not bypass. |
| Secret scan finding | treat as a real leak: rotate the credential, then remove it. Only allowlist a confirmed non-credential by exact fingerprint in `.gitleaksignore`. |
| Image scan fails | rebuild (new base image) or update the dependency; see 5. |
| Deploy aborts "Tag ... now points at ..." | the tag moved after scanning; investigate who pushed it, then re-run. |
| Deploy fails after promotion | the script restores previous traffic automatically; confirm with the rollback `curl` above. |
| "Configuration changed" | before the rollout, nothing was released; after it, the release is live. Undo the Azure change, or update `infra/production-baseline.json` in a pull request if it was intended. |
| "Newer production inputs exist on main" | expected when another pull request merged first. The newer run releases both. |
