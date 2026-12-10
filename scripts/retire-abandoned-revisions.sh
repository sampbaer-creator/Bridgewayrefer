#!/usr/bin/env bash
# Finds and stops abandoned production revisions. Used by the scheduled infrastructure watch only; deployments
# retire their own superseded revisions with retire-nonserving-revisions.sh.
#
# Usage: retire-abandoned-revisions.sh find <app>
#            Prints one line per abandoned revision: "<serving revision><TAB><abandoned revision>". Read-only.
#        retire-abandoned-revisions.sh retire <app> <serving revision> <revision>...
#            Re-evaluates every rule below, then stops only the named revisions that are STILL abandoned while the
#            same serving revision still holds 100% of traffic, and verifies that they stopped.
# Required env: RESOURCE_GROUP. Optional: MIN_AGE_MINUTES (default 60), VERIFY_TIMEOUT_SECONDS (default 180),
#   VERIFY_INTERVAL_SECONDS (default 10). With WATCH_REPORT set, each stop is also written there for the alert log.
#
# A revision counts as abandoned only when ALL of these hold:
#   - the app's traffic is on exactly one revision at 100%, and every traffic entry names a revision (no
#     deployment, traffic split, rollback in progress, or "latest revision" routing);
#   - the revision is active and receives 0% of traffic;
#   - it carries no traffic label: deployment candidates are labelled, and a revision reactivated for a rollback
#     must be labelled first (docs/runbooks/release.md), so both are always left alone;
#   - it was created before the serving revision (a newer one belongs to a deployment in progress);
#   - it was created more than MIN_AGE_MINUTES ago.
# The watch calls `find`, waits about ten minutes, checks that no deployment started, then calls `retire`, so a
# revision is stopped only when it was abandoned on two observations. Stopping a revision keeps it (and its image)
# for rollback; it can be reactivated at any time. Nothing is ever deleted.
#
# Exit codes: 0 done (including "nothing to do" and "conditions changed, left alone"), 1 failure, 2 bad usage.
set -Eeuo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/azure.sh"

command="${1:-}"; app="${2:-}"
[[ "$command" =~ ^(find|retire)$ && -n "$app" ]] || { echo "Usage: $0 find <app> | retire <app> <serving> <revision>..." >&2; exit 2; }
: "${RESOURCE_GROUP:?}"
min_age="${MIN_AGE_MINUTES:-60}"
timeout="${VERIFY_TIMEOUT_SECONDS:-180}"
interval="${VERIFY_INTERVAL_SECONDS:-10}"

# evaluate: prints the serving revision on the first line, then the abandoned revisions, one per line. Returns 3
# when the app is not in a steady state (no abandoned revision can be identified safely), 1 when Azure cannot be read.
evaluate() {
  local traffic rows name weight label created weighted=0 labelled=" " serving_created="" now age
  SERVING=""
  traffic="$(az_retry containerapp ingress traffic show -n "$app" -g "$RESOURCE_GROUP" \
    --query "[].[revisionName || 'LATEST', weight || \`0\`, label || '']" -o tsv)" || return 1
  while IFS=$'\t' read -r name weight label; do
    [[ -z "$name" ]] && continue
    if [[ "$name" == LATEST ]]; then echo "$app: traffic follows the latest revision; not judging revisions" >&2; return 3; fi
    if (( weight > 0 )); then weighted=$((weighted + 1)); (( weight == 100 )) && SERVING="$name"; fi
    [[ -n "$label" ]] && labelled+="$name "
  done <<< "$traffic"
  if [[ -z "$SERVING" || "$weighted" -ne 1 ]]; then
    echo "$app: traffic is not on exactly one revision at 100% (deployment or rollback in progress?); not judging revisions" >&2
    return 3
  fi
  rows="$(az_retry containerapp revision list -n "$app" -g "$RESOURCE_GROUP" \
    --query "[?properties.active].[name, properties.trafficWeight || \`0\`, properties.createdTime, properties.replicas || \`0\`, properties.template.containers[0].resources.cpu, properties.template.containers[0].resources.memory, properties.template.scale.minReplicas || \`0\`, properties.template.scale.maxReplicas || \`0\`]" -o tsv)" || return 1
  while IFS=$'\t' read -r name weight created _; do
    [[ "$name" == "$SERVING" ]] && serving_created="$created"
  done <<< "$rows"
  [[ -n "$serving_created" ]] || { echo "$app: serving revision $SERVING is not listed as active" >&2; return 3; }
  echo "$SERVING"
  now="$(date -u +%s)"
  while IFS=$'\t' read -r name weight created _; do
    [[ -z "$name" || "$name" == "$SERVING" ]] && continue
    [[ "$name" == "$app"--* ]] || { echo "$app: unexpected revision name $name" >&2; return 1; }
    [[ "$weight" == 0 ]] || continue
    if [[ "$labelled" == *" $name "* ]]; then echo "$app: $name is labelled (candidate or held for rollback); left alone" >&2; continue; fi
    if [[ ! "$created" < "$serving_created" ]]; then echo "$app: $name is newer than the serving revision (deployment in progress?); left alone" >&2; continue; fi
    age=$(( (now - $(date -u -d "$created" +%s)) / 60 ))
    if (( age < min_age )); then echo "$app: $name was created ${age} minutes ago (under ${min_age}); left alone for now" >&2; continue; fi
    echo "$name"
  done <<< "$rows"
}

if [[ "$command" == find ]]; then
  status=0; found="$(evaluate)" || status=$?
  (( status == 3 )) && exit 0
  (( status == 0 )) || { annotate error "$app: could not read revisions to look for abandoned ones"; exit 1; }
  serving="$(head -n 1 <<< "$found")"
  while IFS= read -r name; do [[ -n "$name" ]] && printf '%s\t%s\n' "$serving" "$name"; done < <(tail -n +2 <<< "$found")
  exit 0
fi

expected_serving="${3:-}"; shift 3 || true
[[ -n "$expected_serving" && $# -gt 0 ]] || { echo "Usage: $0 retire <app> <serving> <revision>..." >&2; exit 2; }
status=0; still="$(evaluate)" || status=$?
if (( status == 3 )); then annotate notice "$app: no longer in a steady state; abandoned revisions left for the next check"; exit 0; fi
(( status == 0 )) || { annotate error "$app: could not re-read revisions before stopping abandoned ones"; exit 1; }
serving="$(head -n 1 <<< "$still")"; still="$(tail -n +2 <<< "$still")"
if [[ "$serving" != "$expected_serving" ]]; then
  annotate notice "$app: the serving revision changed since the first check; abandoned revisions left for the next check"; exit 0
fi

stopped=()
failed=0
for revision in "$@"; do
  if ! grep -qxF -- "$revision" <<< "$still"; then echo "$app: $revision is no longer abandoned; left alone"; continue; fi
  if az_retry containerapp revision deactivate -n "$app" -g "$RESOURCE_GROUP" --revision "$revision" -o none; then
    stopped+=("$revision")
  else
    annotate error "$app: could not stop abandoned revision $revision"; failed=1
  fi
done

# Verify: every stopped revision is inactive with no replicas, and the serving revision still holds 100%.
deadline=$((SECONDS + timeout))
while (( ${#stopped[@]} > 0 )); do
  problems=""
  for revision in "${stopped[@]}"; do
    state="$(az_retry containerapp revision show -n "$app" -g "$RESOURCE_GROUP" --revision "$revision" \
      --query "[[properties.active, properties.replicas || \`0\`]]" -o tsv | tr '\t' ' ')" || state="unreadable"
    [[ "$state" == "false 0" || "$state" == "False 0" ]] || problems+="$revision ($state) "
  done
  [[ -z "$problems" ]] && break
  if (( SECONDS >= deadline )); then annotate error "$app: abandoned revisions did not stop within ${timeout}s: $problems"; failed=1; break; fi
  sleep "$interval"
done
weight="$(az_retry containerapp revision show -n "$app" -g "$RESOURCE_GROUP" --revision "$expected_serving" --query properties.trafficWeight -o tsv)" || weight="unreadable"
[[ "$weight" == 100 ]] || { annotate error "$app: serving revision $expected_serving reports ${weight}% of traffic after the cleanup"; failed=1; }

for revision in "${stopped[@]}"; do
  annotate warning "$app: stopped abandoned revision $revision (inactive, no traffic, unlabelled, older than $expected_serving); it can be reactivated for rollback"
done
exit "$failed"
