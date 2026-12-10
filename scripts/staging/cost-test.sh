#!/usr/bin/env bash
# Temporary staging test for the cost changes: proves on real Azure Container Apps what the mocked tests cannot.
#
# Usage: scripts/staging/cost-test.sh                   plan only (default): prints what would be created and the
#                                                         worst-case cost, creates nothing
#        CONFIRM_STAGING_TEST=yes scripts/staging/cost-test.sh --provision
#
# Optional env:
#   LOCATION            region (default westus2, same as production)
#   MAX_MINUTES         hard time limit; the test aborts and cleans up when it is reached (default 60)
#   WEB_TEST_IMAGE      image for the scale-to-zero app (default: Microsoft's public quickstart image). Set it to a
#                       production web image by digest, e.g. bridgewayacr3560.azurecr.io/bridgeway-web@sha256:...,
#                       to measure the real cold start; that also needs WEB_TEST_PORT=3000 and ACR_NAME, and grants
#                       the temporary app AcrPull on the registry (removed again during cleanup).
#   COLD_START_SAMPLES  cold starts to measure (default 3; each waits for the app to scale to zero)
#
# What it creates, all in a new resource group named bw-costtest-<UTC timestamp> and tagged with an expiry:
#   a Consumption-only Container Apps environment (no Log Analytics workspace) and two apps in Multiple revision
#   mode sized 0.25 vCPU / 0.5Gi: "api" (1 replica, like production) and "web" (0-2 replicas).
# What it checks:
#   1. the JSON merge patch used by deploy-production.sh sets cooldownPeriod=60, keeps the containers, and the
#      revision it creates receives no traffic;
#   2. `az containerapp update` (the rollout's staging command) keeps the cooldown and applies CPU, memory and
#      replica settings to the new revision;
#   3. how healthState / provisioningState / replicas behave for a revision that can scale to zero;
#   4. labelled candidate URLs wake a scaled-to-zero revision;
#   5. retire-nonserving-revisions.sh and check-revisions.sh against real Azure output, including the refusal to
#      touch a newer in-flight revision;
#   6. cold-start latency after the web app has scaled to zero.
# Cleanup always runs (normal exit, failure, Ctrl+C or time limit): the resource group is deleted and any AcrPull
# assignment it created is removed.
set -Eeuo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
source scripts/lib/azure.sh

location="${LOCATION:-westus2}"
max_minutes="${MAX_MINUTES:-60}"
samples="${COLD_START_SAMPLES:-3}"
image="${WEB_TEST_IMAGE:-mcr.microsoft.com/k8se/quickstart:latest}"
port="${WEB_TEST_PORT:-80}"
api_image="mcr.microsoft.com/k8se/quickstart:latest"
stamp="$(date -u +%Y%m%d%H%M)"
rg="bw-costtest-$stamp"; env_name="bw-costtest-env"
expires="$(date -u -d "+$((max_minutes + 30)) minutes" +%Y-%m-%dT%H:%MZ 2>/dev/null || echo "+${max_minutes}m")"

# Worst case: both web replicas and the api replica run at the active rate for the whole time limit.
# Active Consumption rates, West US 2: vCPU $0.000034/s, memory $0.000004/GiB-s (idle rates are lower).
estimate="$(awk -v m="$max_minutes" 'BEGIN { rate = 0.25 * 0.000034 + 0.5 * 0.000004; printf "%.2f", rate * 3 * m * 60 }')"
cap="0.50"

echo "Staging cost test plan"
echo "  resource group : $rg ($location), tagged expiresAt=$expires"
echo "  apps           : api (0.25 vCPU / 0.5Gi, 1 replica) and web (0.25 vCPU / 0.5Gi, 0-2 replicas, cooldown 60s)"
echo "  web image      : $image"
echo "  time limit     : $max_minutes minutes; cold-start samples: $samples"
echo "  worst-case cost: \$$estimate (cap \$$cap); no Log Analytics, no registry writes, no production resources touched"
[[ "$image" != *.azurecr.io/* ]] || echo "  registry       : grants the temporary web app AcrPull on ${image%%/*} (removed during cleanup)"
awk -v e="$estimate" -v c="$cap" 'BEGIN { exit !(e <= c) }' || { echo "Worst case exceeds the \$$cap cap; lower MAX_MINUTES." >&2; exit 2; }
(( samples >= 1 && samples <= 5 )) || { echo "COLD_START_SAMPLES must be 1-5" >&2; exit 2; }

if [[ "${1:-}" != "--provision" ]]; then echo "Plan only. Nothing was created."; exit 0; fi
[[ "${CONFIRM_STAGING_TEST:-}" == "yes" ]] || { echo "Refusing to provision without CONFIRM_STAGING_TEST=yes" >&2; exit 2; }

acr_assignment=""
results="$(mktemp)"
cleanup() {
  local status=$?
  trap - EXIT INT TERM
  [[ -n "${watchdog:-}" ]] && kill "$watchdog" 2>/dev/null || true
  echo "== Cleanup"
  if [[ -n "$acr_assignment" ]]; then az role assignment delete --ids "$acr_assignment" -o none 2>/dev/null && echo "Removed temporary AcrPull assignment" || echo "WARNING: remove AcrPull assignment $acr_assignment manually"; fi
  if az group exists -n "$rg" 2>/dev/null | grep -q true; then
    az group delete -n "$rg" --yes --no-wait && echo "Deleting resource group $rg (runs in the background; check with: az group exists -n $rg)" \
      || echo "WARNING: delete resource group $rg manually: az group delete -n $rg --yes"
  fi
  echo "== Results"; cat "$results"; rm -f "$results"
  exit "$status"
}
trap cleanup EXIT
trap 'echo "Interrupted"; exit 130' INT TERM
( sleep $((max_minutes * 60)); echo "Time limit of $max_minutes minutes reached; aborting." >&2; kill -TERM $$ ) & watchdog=$!

pass() { echo "PASS  $*" | tee -a "$results"; }
fail() { echo "FAIL  $*" | tee -a "$results"; failures=$((failures + 1)); }
info() { echo "INFO  $*" | tee -a "$results"; }
failures=0
app_show() { az_retry containerapp show -n "$1" -g "$rg" --query "$2" -o tsv; }
wait_app() { for _ in $(seq 1 60); do [[ "$(app_show "$1" properties.provisioningState)" == Succeeded ]] && return 0; sleep 5; done; return 1; }

echo "== Creating $rg"
az group create -n "$rg" -l "$location" --tags purpose=bridgeway-cost-test expiresAt="$expires" -o none
az containerapp env create -n "$env_name" -g "$rg" -l "$location" --logs-destination none -o none

registry_args=()
if [[ "$image" == *.azurecr.io/* ]]; then
  : "${ACR_NAME:?ACR_NAME is required for a registry image}"
  registry_args=(--registry-server "${image%%/*}" --registry-identity system)
fi
az containerapp create -n api -g "$rg" --environment "$env_name" --image "$api_image" --target-port 80 --ingress internal \
  --revisions-mode multiple --revision-suffix a1 --cpu 0.25 --memory 0.5Gi --min-replicas 1 --max-replicas 1 -o none
az containerapp create -n web -g "$rg" --environment "$env_name" --image "$image" --target-port "$port" --ingress external \
  --revisions-mode multiple --revision-suffix w1 --cpu 0.25 --memory 0.5Gi --min-replicas 1 --max-replicas 2 \
  --env-vars BRIDGEWAYREFER_API_ORIGIN=https://example.invalid "${registry_args[@]}" -o none
if [[ ${#registry_args[@]} -gt 0 ]]; then
  principal="$(app_show web identity.principalId)"
  acr_assignment="$(az role assignment list --assignee "$principal" --scope "$(az acr show -n "$ACR_NAME" --query id -o tsv)" --query "[0].id" -o tsv || true)"
fi
az containerapp ingress traffic set -n api -g "$rg" --revision-weight api--a1=100 -o none
az containerapp ingress traffic set -n web -g "$rg" --revision-weight web--w1=100 -o none
info "created like production today: web min 1 / cooldown $(app_show web properties.template.scale.cooldownPeriod)s"

echo "== 1. Cooldown merge patch (as in deploy-production.sh ensure_web_cooldown)"
web_id="$(app_show web id)"
az rest --method patch --url "https://management.azure.com${web_id}?api-version=2025-07-01" \
  --body '{"properties":{"template":{"revisionSuffix":"w1-cfg","scale":{"cooldownPeriod":60}}}}' -o none
wait_app web || fail "web did not finish provisioning after the patch"
[[ "$(app_show web properties.template.scale.cooldownPeriod)" == 60 ]] && pass "merge patch set cooldownPeriod=60" || fail "cooldown not set by merge patch"
[[ "$(app_show web 'properties.template.containers[0].image')" == "$image" ]] && pass "merge patch kept the container image" || fail "merge patch changed the containers"
[[ "$(az_retry containerapp revision show -n web -g "$rg" --revision web--w1-cfg --query properties.trafficWeight -o tsv)" == 0 ]] \
  && pass "revision created by the patch receives no traffic" || fail "patch revision received traffic"
[[ "$(az_retry containerapp revision show -n web -g "$rg" --revision web--w1 --query properties.trafficWeight -o tsv)" == 100 ]] \
  && pass "serving revision kept 100% of traffic" || fail "serving revision lost traffic"

echo "== 2. Rollout staging command keeps the cooldown"
az containerapp update -n api -g "$rg" --image "$api_image" --revision-suffix a2 --cpu 0.25 --memory 0.5Gi --min-replicas 1 --max-replicas 1 -o none
az containerapp update -n web -g "$rg" --image "$image" --revision-suffix w2 --cpu 0.25 --memory 0.5Gi --min-replicas 0 --max-replicas 2 \
  --set-env-vars BRIDGEWAYREFER_API_ORIGIN=https://example.invalid/v2 -o none
[[ "$(app_show web properties.template.scale.cooldownPeriod)" == 60 ]] && pass "cooldown survived az containerapp update" || fail "az containerapp update dropped the cooldown"
read -r r_cpu r_mem r_min r_max r_cool < <(az_retry containerapp revision show -n web -g "$rg" --revision web--w2 \
  --query "[[properties.template.containers[0].resources.cpu, properties.template.containers[0].resources.memory, properties.template.scale.minReplicas || \`0\`, properties.template.scale.maxReplicas, properties.template.scale.cooldownPeriod || 'unset']]" -o tsv | tr '\t' ' ') || true
info "revision web--w2 reports cpu=$r_cpu memory=$r_mem min=$r_min max=$r_max cooldown=$r_cool"
same_number "$r_cpu" 0.25 && same_memory "$r_mem" 0.5Gi && [[ "$r_min" == 0 && "$r_max" == 2 ]] && pass "candidate carries 0.25 vCPU / 0.5Gi / 0-2 replicas" || fail "candidate settings differ"

echo "== 3. Health of a revision that can scale to zero (wait_healthy behaviour)"
for i in $(seq 1 18); do
  line="$(az_retry containerapp revision show -n web -g "$rg" --revision web--w2 --query "[[properties.healthState, properties.provisioningState, properties.runningState, properties.replicas]]" -o tsv | tr '\t' ' ')"
  echo "  t+$((i * 10 - 10))s  $line"
  [[ $i -eq 1 || $i -eq 18 ]] && info "web--w2 at t+$((i * 10 - 10))s: $line"
  sleep 10
done

echo "== 4. Labelled candidate URL wakes the revision"
az containerapp revision label add -n web -g "$rg" --revision web--w2 --label candidate -o none --yes
fqdn="$(app_show web properties.configuration.ingress.fqdn)"; label_host="web---candidate.${fqdn#*.}"
code="$(curl -s -o /dev/null -w '%{http_code} %{time_total}' --max-time 60 "https://$label_host/" || true)"
[[ "$code" == 200* ]] && pass "labelled URL answered (${code#* }s)" || fail "labelled URL answered '$code'"
az containerapp ingress traffic set -n api -g "$rg" --revision-weight api--a2=100 -o none
az containerapp ingress traffic set -n web -g "$rg" --revision-weight web--w2=100 -o none

echo "== 5. Revision scripts against real Azure output"
az containerapp update -n web -g "$rg" --image "$image" --revision-suffix w3 -o none   # a newer, in-flight-like revision
if bash scripts/retire-nonserving-revisions.sh web "$rg" web--w2; then fail "retire accepted while a newer revision exists"
else [[ "$(az_retry containerapp revision show -n web -g "$rg" --revision web--w3 --query properties.active -o tsv)" == true ]] \
  && pass "retire left the newer revision running and reported it" || fail "retire touched the newer revision"; fi
RESOURCE_GROUP="$rg" API_APP=api WEB_APP=web bash scripts/check-revisions.sh pre && fail "pre-check passed with a newer revision in flight" \
  || pass "pre-check blocks a rollout while a newer revision is in flight"
az containerapp revision deactivate -n web -g "$rg" --revision web--w3 -o none
bash scripts/retire-nonserving-revisions.sh api "$rg" api--a2 && pass "retire verified api cleanup" || fail "retire failed for api"
bash scripts/retire-nonserving-revisions.sh web "$rg" web--w2 && pass "retire verified web cleanup (w1 and w1-cfg stopped)" || fail "retire failed for web"
RESOURCE_GROUP="$rg" API_APP=api WEB_APP=web bash scripts/check-revisions.sh post && pass "post-deployment check passes on real Azure output" || fail "post-deployment check failed"

echo "== 6. Cold starts after scale to zero"
for n in $(seq 1 "$samples"); do
  for _ in $(seq 1 30); do
    [[ "$(az_retry containerapp revision show -n web -g "$rg" --revision web--w2 --query "properties.replicas || \`0\`" -o tsv)" == 0 ]] && break
    sleep 10
  done
  replicas="$(az_retry containerapp revision show -n web -g "$rg" --revision web--w2 --query "properties.replicas || \`0\`" -o tsv)"
  [[ "$replicas" == 0 ]] || { fail "web did not scale to zero within 5 minutes (replicas=$replicas)"; break; }
  cold="$(curl -s -o /dev/null -w '%{http_code} %{time_total}' --max-time 120 "https://$fqdn/" || true)"
  warm="$(curl -s -o /dev/null -w '%{http_code} %{time_total}' --max-time 30 "https://$fqdn/" || true)"
  info "sample $n: cold start ${cold#* }s (HTTP ${cold%% *}), warm ${warm#* }s (HTTP ${warm%% *})"
done

(( failures == 0 )) && echo "All staging checks passed." || { echo "$failures staging check(s) failed." >&2; exit 1; }
