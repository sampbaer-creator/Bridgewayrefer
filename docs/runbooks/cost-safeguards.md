# Cost and infrastructure safeguards

These safeguards exist because stale revisions kept running in November 2026 and produced a large, unexpected bill.
They keep total Azure spend below the approved monthly limit and make any unexpected change visible within minutes.

## What protects production

| Safeguard | Where | What it does |
|---|---|---|
| Approved runtime settings | `infra/production-runtime.env` | CPU, memory, replicas and web cooldown applied to every release. |
| Approved limits | `infra/approved-limits.env` | Upper limits. Deployments, CI and the watch refuse anything larger. Raising a limit is its own reviewed change. |
| One deployment at a time | `deploy-production.yml` concurrency group; `Deploy-Production.ps1` refuses while a GitHub deployment runs; the pre-deployment check refuses while a newer candidate revision exists | Prevents overlapping rollouts. |
| Revision cleanup after every release | `scripts/retire-nonserving-revisions.sh` | Stops older revisions after promotion, verifies the result and fails the run visibly if anything is left. |
| Post-deployment checks | `deploy-production.yml` | Exactly one active revision per app, settings within limits, approved configuration unchanged, infrastructure watch enabled. |
| Infrastructure watch, every 30 minutes | `.github/workflows/revision-watch.yml`, started by the watch scheduler in `infra/monitoring.bicep` (GitHub's own schedule is a backup) | Stops confirmed abandoned revisions; checks revisions, replicas and allocations; checks for unapproved resources, changes by unapproved identities and configuration drift; probes the public site every third hour. |
| Alert log and email | `infra/monitoring.bicep` | One $0.50/month log alert emails the owner when an email notification fails every delivery attempt, when the watch fails or stops a revision, and when the watch has not reported for 120 minutes. Metric alerts cover 5xx errors, throttling, restarts and memory pressure. |
| Budgets and anomaly alert | `infra/budget.bicep` | Actual spend at 25/50/75/90/100% and forecast at 90/100/125% of the monthly budget, plus a daily cost anomaly alert. Budgets exclude tax. |

## Abandoned revisions

The watch stops a revision only when it is active, gets 0% of traffic, has no traffic label, was created before
the serving revision and more than an hour ago, traffic is on exactly one revision, no deployment is running,
and all of that is still true ten minutes later. It never deletes anything, and a stopped revision can be
reactivated at any time.

**Before reactivating an old revision for a rollback, label it** (`--label rollback`), as in the
[release runbook](release.md). The watch never touches a labelled revision.

## When an alert arrives

| Alert | First action |
|---|---|
| Infrastructure watch failed | Open the run link in the alert. In the workspace, `BridgeWayWatch_CL \| order by TimeGenerated desc` shows the full detail, including the caller of any unapproved change. |
| Watch stopped an abandoned revision | Nothing is broken. Check why the revision was left running (an interrupted deployment or a manual change). |
| Watch has not reported for 120 minutes | Start a run now: Actions > Infrastructure watch > Run workflow. Then find why it stopped: the run history of the `bridgeway-prod-watch-scheduler` logic app (a 401 means the GitHub token expired: see [Watch scheduler](#watch-scheduler)), the workflow is disabled in GitHub, or a step is failing (usually the Azure sign-in). |
| Unapproved resource or change | If it was you or an approved change, add it to `infra/approved-resources.txt` or the `APPROVED_CALLER_IDS` variable of the `revision-watch` environment. Otherwise treat it as a security incident: rotate credentials and remove the resource. |
| Configuration drift | If the change was intended, regenerate the baseline in the same pull request: `RESOURCE_GROUP=BridgeWay bash scripts/check-infrastructure.sh baseline > infra/production-baseline.json`. |
| Budget or anomaly alert | Cost Management > Cost analysis, grouped by resource and meter, then the rows above. |

## Watch scheduler

GitHub runs scheduled workflows on a best-effort basis and skipped most of this repository's watch slots in
December 2026, which raised the silent-watch alert while nothing was wrong. A Consumption logic app,
`bridgeway-prod-watch-scheduler` (`watchScheduler` in `infra/monitoring.bicep`), starts the watch at :11 and :41
of every hour through the GitHub API; the first run of every third hour also probes the public site. It costs
nothing in practice: about 1,500 runs a month of two built-in operations, inside the Consumption plan's free
monthly built-in executions. The GitHub schedule stays as a backup, and the watch's concurrency group stops runs
from overlapping.

It needs one secret, a GitHub token that can only start workflows in this repository:

1. GitHub > Settings > Developer settings > Fine-grained personal access tokens > Generate new token.
   Resource owner `sampbaer-creator`, repository access **Only select repositories**: `Bridgewayrefer`,
   repository permission **Actions: Read and write** (nothing else), expiry one year. Note the expiry date.
2. Deploy the monitoring template with the token. Run `what-if` first and check that it changes only the log
   alert (the silent window moves to 120 minutes) and adds the logic app:

```bash
RG=BridgeWay
read -rsp 'GitHub token: ' WATCH_TOKEN; echo
read -rp 'Alert email: ' FOUNDER_EMAIL
params=(
  name=bridgeway-prod
  location="$(az monitor log-analytics workspace show -g $RG -n bridgeway-prod-logs --query location -o tsv)"
  environmentName="$(az containerapp show -g $RG -n bridgeway-api --query properties.managedEnvironmentId -o tsv | xargs basename)"
  webId="$(az containerapp show -g $RG -n bridgeway-web --query id -o tsv)"
  apiId="$(az containerapp show -g $RG -n bridgeway-api --query id -o tsv)"
  cosmosId="$(az cosmosdb list -g $RG --query '[0].id' -o tsv)"
  founderEmail="$FOUNDER_EMAIL"
  watchDispatchToken="$WATCH_TOKEN"
)
az deployment group what-if -g $RG -n monitoring -f infra/monitoring.bicep -p "${params[@]}"
az deployment group create  -g $RG -n monitoring -f infra/monitoring.bicep -p "${params[@]}"
unset WATCH_TOKEN
```

3. Check: within 30 minutes, Actions > Infrastructure watch shows a run started by `workflow_dispatch`, and the
   logic app's run history shows `Succeeded`.

Before the token expires, create a new one and run step 2 again. If it expires first, the logic app's runs fail with
401, the watch falls back to GitHub's schedule, and the silent-watch alert fires if that is not enough. Deploying
without `watchDispatchToken` removes nothing; delete the logic app in the portal to stop it.

## Identities

- `bridgeway-revision-watch` (managed identity, GitHub environment `revision-watch`, branch `main` only): Reader on the subscription, a custom role that can only read and stop revisions of the two production apps, and Monitoring Metrics Publisher on the watch data collection rule.
- The production deployment identity is unchanged.

## Changing the limits

Edit `infra/approved-limits.env` and `infra/production-runtime.env` in one reviewed pull request, together with
the expected monthly cost. CI runs the config tests, the deployment applies the new values, and the watch checks them.
