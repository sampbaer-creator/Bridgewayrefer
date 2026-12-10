#!/usr/bin/env bash
# Read-only revision and runtime-settings check for the production Container Apps.
#
# Usage: check-revisions.sh <pre|post|scheduled>
# Required env: RESOURCE_GROUP, API_APP, WEB_APP. Optional: RUNTIME_CONFIG (default infra/production-runtime.env).
#
#   pre        Before a rollout. Fails if the apps are not in Multiple revision mode, if traffic is not on exactly
#              one revision at 100%, or if an active revision newer than the serving one exists (a deployment may
#              already be in progress). Stale older revisions and settings drift are warnings only: the rollout
#              applies the configured settings and retires older revisions after promotion.
#   post       After a rollout and cleanup. Everything must match: one active revision per app at 100%, no other
#              revision running replicas, and the serving revisions carry the configured CPU, memory and scaling.
#   scheduled  Same checks as post, run independently on a timer to catch drift and stale workers.
#
# In every mode it also fails (warns in pre) when any active revision is allocated more CPU or memory than
# infra/approved-limits.env allows, and (post/scheduled) when an app runs more replicas in total than its maximum.
#
# Never changes anything in Azure. Exit 0 when healthy, 1 when any check fails, 2 on bad usage.
set -Eeuo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/azure.sh"

mode="${1:-}"
[[ "$mode" =~ ^(pre|post|scheduled)$ ]] || { echo "Usage: $0 <pre|post|scheduled>" >&2; exit 2; }
: "${RESOURCE_GROUP:?}" "${API_APP:?}" "${WEB_APP:?}"
load_runtime_config

failures=0
fail() { annotate error "$1"; failures=$((failures + 1)); }
warn() { annotate warning "$1"; }
strict() { [[ "$mode" != pre ]]; }
blank() { [[ -z "$1" || "$1" == None || "$1" == null ]]; }

check_app() { # check_app <app> <cpu> <memory> <min> <max> <cooldown or empty>
  local app="$1" cpu="$2" memory="$3" min="$4" max="$5" cooldown="$6"
  local app_mode app_cooldown rows inactive_running
  read -r app_mode app_cooldown < <(az_retry containerapp show -n "$app" -g "$RESOURCE_GROUP" \
    --query "[[properties.configuration.activeRevisionsMode, properties.template.scale.cooldownPeriod || 'unset']]" -o tsv | tr '\t' ' ') || true
  [[ "$app_mode" == "Multiple" ]] || fail "$app is in ${app_mode:-unknown} revision mode; the rollout requires Multiple"

  rows="$(az_retry containerapp revision list -n "$app" -g "$RESOURCE_GROUP" \
    --query "[?properties.active].[name, properties.trafficWeight || \`0\`, properties.createdTime, properties.replicas || \`0\`, properties.template.containers[0].resources.cpu, properties.template.containers[0].resources.memory, properties.template.scale.minReplicas || \`0\`, properties.template.scale.maxReplicas || \`0\`]" -o tsv)"

  local serving="" serving_created="" serving_line="" weighted=0 active=0 name weight created replicas r_cpu r_mem r_min r_max
  while IFS=$'\t' read -r name weight created replicas r_cpu r_mem r_min r_max; do
    [[ -z "$name" ]] && continue
    active=$((active + 1))
    if ! blank "$weight" && (( weight > 0 )); then
      weighted=$((weighted + 1))
      if (( weight == 100 )); then serving="$name"; serving_created="$created"
        serving_line="$replicas"$'\t'"$r_cpu"$'\t'"$r_mem"$'\t'"$r_min"$'\t'"$r_max"; fi
    fi
  done <<< "$rows"

  if [[ -z "$serving" || "$weighted" -ne 1 ]]; then
    fail "$app: traffic is not on exactly one revision at 100% ($weighted revisions receive traffic); a deployment or rollback may be in progress"
    return
  fi

  while IFS=$'\t' read -r name weight created _; do
    [[ -z "$name" || "$name" == "$serving" ]] && continue
    if [[ ! "$created" < "$serving_created" ]]; then
      fail "$app: $name is active, receives no traffic and is newer than the serving revision $serving (deployment in progress?)"
    elif strict; then
      fail "$app: stale revision $name is still active and may be running a replica (and, for the API, a second AlertWorker)"
    else
      warn "$app: stale revision $name is still active; it will be retired after this rollout is promoted"
    fi
  done <<< "$rows"

  # Unexpected allocations: no active revision (serving or not) may be larger than the approved limits, and the
  # app as a whole may not run more replicas than its configured maximum.
  local total_replicas=0 cpu_limit mem_limit
  if [[ "$app" == "$API_APP" ]]; then cpu_limit="$MAX_API_CPU"; mem_limit="$MAX_API_MEMORY"; else cpu_limit="$MAX_WEB_CPU"; mem_limit="$MAX_WEB_MEMORY"; fi
  while IFS=$'\t' read -r name weight created replicas r_cpu r_mem r_min r_max; do
    [[ -z "$name" ]] && continue
    blank "$replicas" || total_replicas=$((total_replicas + replicas))
    if ! not_above "${r_cpu:-999}" "$cpu_limit" || ! not_above "$(r="${r_mem:-999Gi}"; echo "${r%Gi}")" "${mem_limit%Gi}"; then
      if strict; then fail "$app: active revision $name is allocated ${r_cpu:-?} vCPU / ${r_mem:-?}, above the approved limit $cpu_limit vCPU / $mem_limit"
      else warn "$app: active revision $name is allocated ${r_cpu:-?} vCPU / ${r_mem:-?}, above the approved limit $cpu_limit vCPU / $mem_limit"; fi
    fi
  done <<< "$rows"
  if strict && (( total_replicas > max )); then fail "$app: $total_replicas replicas are running across its revisions, above the configured maximum $max"; fi

  if strict; then
    inactive_running="$(az_retry containerapp revision list -n "$app" -g "$RESOURCE_GROUP" --all \
      --query "[?!properties.active && properties.replicas > \`0\`].name" -o tsv)"
    [[ -z "$inactive_running" ]] || fail "$app: deactivated revisions still running replicas: $(echo $inactive_running)"
  fi

  IFS=$'\t' read -r replicas r_cpu r_mem r_min r_max <<< "$serving_line"
  local drift=""
  same_number "$r_cpu" "$cpu" || drift+="cpu ${r_cpu:-?} (want $cpu); "
  same_memory "$r_mem" "$memory" || drift+="memory ${r_mem:-?} (want $memory); "
  # An unset minReplicas means 0.
  blank "$r_min" && r_min=0
  [[ "$r_min" == "$min" ]] || drift+="min replicas $r_min (want $min); "
  [[ "$r_max" == "$max" ]] || drift+="max replicas ${r_max:-?} (want $max); "
  if [[ -n "$cooldown" ]]; then [[ "$app_cooldown" == "$cooldown" ]] || drift+="cooldown $([[ "$app_cooldown" =~ ^[0-9]+$ ]] && echo "${app_cooldown}s" || echo unset) (want ${cooldown}s); "; fi
  if [[ -n "$drift" ]]; then
    if strict; then fail "$app: serving revision $serving does not match infra/production-runtime.env: ${drift%; }"
    else warn "$app: serving revision $serving differs from infra/production-runtime.env (${drift%; }); this rollout applies the configured values"; fi
  fi
  if strict && ! blank "$replicas" && (( replicas > max )); then fail "$app: serving revision runs $replicas replicas, above the configured maximum $max"; fi

  echo "$app: $active active revision(s); serving $serving at 100% with ${replicas:-0} replica(s)"
}

check_app "$API_APP" "$API_CPU" "$API_MEMORY" "$API_MIN_REPLICAS" "$API_MAX_REPLICAS" ""
check_app "$WEB_APP" "$WEB_CPU" "$WEB_MEMORY" "$WEB_MIN_REPLICAS" "$WEB_MAX_REPLICAS" "$WEB_COOLDOWN_SECONDS"

if (( failures > 0 )); then echo "Revision check ($mode) found $failures problem(s)" >&2; exit 1; fi
echo "Revision check ($mode) passed"
