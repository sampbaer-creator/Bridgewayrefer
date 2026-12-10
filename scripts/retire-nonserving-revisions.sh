#!/usr/bin/env bash
# Stop old revisions that receive no traffic, keeping their images and settings for rollback.
#
# Usage: retire-nonserving-revisions.sh <app> <resource group> <serving revision>
#
# Safety rules:
#   - refuses to run unless <serving revision> belongs to <app> and serves 100% of traffic;
#   - only stops revisions created BEFORE the serving revision, so a newer revision (for example a candidate
#     from a deployment started elsewhere) is never touched; it is reported instead;
#   - re-checks that the serving revision still has 100% before every deactivation and stops if it does not.
# Every Azure call is retried on transient failure. Afterwards the result is verified: the serving revision must
# hold 100% of traffic and no older revision may still be active or running replicas.
#
# Exit codes: 0 verified clean, 1 cleanup or verification failed, 2 refused (precondition not met).
# Failures are reported as GitHub annotations and, when REVISION_CLEANUP_REPORT is set, appended to that file,
# so the workflow can fail visibly without rolling back a healthy deployment.
set -Eeuo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/azure.sh"

app="${1:?app name required}"
group="${2:?resource group required}"
keep="${3:?serving revision required}"
timeout="${VERIFY_TIMEOUT_SECONDS:-180}"
interval="${VERIFY_INTERVAL_SECONDS:-10}"

report() { # report <message>: print the failure and record it for the workflow
  annotate error "$app: $1"
  [[ -z "${REVISION_CLEANUP_REPORT:-}" ]] || echo "$app: $1" >> "$REVISION_CLEANUP_REPORT"
}

[[ "$keep" == "$app"--* ]] || { report "Revision $keep does not belong to $app"; exit 2; }

serving_weight() { az_retry containerapp revision show -n "$app" -g "$group" --revision "$keep" --query properties.trafficWeight -o tsv; }

weight="$(serving_weight)" || { report "Could not read traffic for $keep"; exit 1; }
[[ "$weight" == "100" ]] || { report "Refusing cleanup: $keep serves ${weight:-unknown}% of traffic, not 100%"; exit 2; }
keep_created="$(az_retry containerapp revision show -n "$app" -g "$group" --revision "$keep" --query properties.createdTime -o tsv)" \
  || { report "Could not read the creation time of $keep"; exit 1; }
[[ -n "$keep_created" ]] || { report "$keep has no creation time"; exit 1; }

candidates="$(az_retry containerapp revision list -n "$app" -g "$group" \
  --query "[?properties.active && properties.trafficWeight==\`0\` && name!='$keep'].[name,properties.createdTime]" -o tsv)" \
  || { report "Could not list active revisions"; exit 1; }

failed=0
newer=" "
while IFS=$'\t' read -r revision created; do
  [[ -z "$revision" ]] && continue
  if [[ "$revision" != "$app"--* || "$revision" == "$keep" ]]; then report "Unexpected revision name $revision"; exit 1; fi
  # ISO-8601 UTC timestamps from the same API compare correctly as strings.
  if [[ ! "$created" < "$keep_created" ]]; then
    report "Left $revision running: it is newer than the serving revision $keep (another deployment may be in progress)"
    failed=1; newer+="$revision "; continue
  fi
  weight="$(serving_weight)" || { report "Could not re-check traffic before stopping $revision"; exit 1; }
  [[ "$weight" == "100" ]] || { report "Stopped cleanup: $keep no longer serves 100% of traffic (${weight:-unknown}%)"; exit 2; }
  if az_retry containerapp revision deactivate -n "$app" -g "$group" --revision "$revision" -o none; then
    echo "Stopped non-serving revision $revision"
  else
    report "Could not stop $revision"; failed=1
  fi
done <<< "$candidates"

# Verify. Deactivation is asynchronous, so poll until the state settles or the timeout passes.
# Newer revisions that were deliberately left alone are already reported and are not waited for.
deadline=$((SECONDS + timeout))
while :; do
  problems=""
  weight="$(serving_weight)" || weight="unreadable"
  [[ "$weight" == "100" ]] || problems+="$keep serves ${weight}% of traffic; "
  if others="$(az_retry containerapp revision list -n "$app" -g "$group" --all \
      --query "[?name!='$keep' && (properties.active || properties.replicas > \`0\`)].[name,properties.active,properties.replicas]" -o tsv)"; then
    while IFS=$'\t' read -r name active replicas; do
      [[ -z "$name" || "$newer" == *" $name "* ]] && continue
      problems+="$name is still active=$active with ${replicas:-0} replicas; "
    done <<< "$others"
  else
    problems+="could not list revisions; "
  fi
  [[ -z "$problems" ]] && break
  if (( SECONDS >= deadline )); then report "Revision cleanup not verified after ${timeout}s: ${problems%; }"; exit 1; fi
  sleep "$interval"
done

[[ "$failed" -eq 0 ]] || exit 1
echo "Verified: $keep serves 100% of $app traffic and no older revision is active or running"
