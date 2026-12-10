#!/usr/bin/env bash
# Tests scripts/check-revisions.sh and the runtime config parser against a stateful fake `az` (nothing touches Azure).
set -Eeuo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
work="$(mktemp -d "${TMPDIR:-/tmp}/bridgeway-check.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin"
cp tests/lib/fake-az "$work/bin/az"
printf '#!/usr/bin/env bash\nexit 0\n' > "$work/bin/sleep"
chmod +x "$work/bin/"*
failures=0
T=$'\t'
# rev <app> <name> <weight> <created> <active> <replicas> <cpu> <memory> <min> <max>
rev() { local IFS="$T"; echo "$*"; }
api_ok="$(rev api api--a2 100 2026-12-05T00:00:00+00:00 True 1 0.25 0.5Gi 1 1)"
web_ok="$(rev web web--w2 100 2026-12-05T00:00:00+00:00 True 0 0.25 0.5Gi 0 2)"
state() { printf '%s\n' "$@" > "$work/state"; }

run() { # run <mode> <expected exit> <label> [VAR=value ...]
  local mode="$1" expected="$2" label="$3" status=0; shift 3
  env PATH="$work/bin:$PATH" FAKE_STATE="$work/state" AZ_RETRY_DELAY_SECONDS=0 RESOURCE_GROUP=rg API_APP=api WEB_APP=web "$@" \
    bash scripts/check-revisions.sh "$mode" > "$work/log" 2>&1 || status=$?
  if [[ "$status" -eq "$expected" ]]; then echo "ok   - [$mode] $label"; else
    echo "FAIL - [$mode] $label: expected exit $expected, got $status"; sed 's/^/       /' "$work/log"; failures=$((failures + 1)); fi
}
logs() { if grep -q -- "$2" "$work/log"; then echo "ok   -   $1"; else echo "FAIL -   $1 (missing: $2)"; sed 's/^/       /' "$work/log"; failures=$((failures + 1)); fi; }

state "$api_ok" "$web_ok"
for mode in pre post scheduled; do run "$mode" 0 "healthy production passes"; done

state "$api_ok" "$web_ok" "$(rev api api--a1 0 2026-12-01T00:00:00+00:00 True 1 0.5 1Gi 1 1)"
run post 1 "an older active revision is an excessive active revision"
logs "names the stale revision" "stale revision api--a1"
run scheduled 1 "the scheduled check catches it too"
run pre 0 "before a rollout it is only a warning (the rollout retires it)"
logs "warning issued" "will be retired"

state "$api_ok" "$web_ok" "$(rev api api--a3 0 2026-12-06T00:00:00+00:00 True 1 0.25 0.5Gi 1 1)"
run pre 1 "a newer revision without traffic means another deployment is in flight"
logs "explains why" "deployment in progress"

state "$(rev api api--a2 50 2026-12-05T00:00:00+00:00 True 1 0.25 0.5Gi 1 1)" "$(rev api api--a1 50 2026-12-01T00:00:00+00:00 True 1 0.25 0.5Gi 1 1)" "$web_ok"
run pre 1 "split traffic blocks a rollout"

state "$(rev api api--a2 100 2026-12-05T00:00:00+00:00 True 1 0.5 1Gi 1 1)" "$web_ok"
run post 1 "size drift fails after a rollout"
logs "reports the drift" "cpu 0.5 (want 0.25)"
run pre 0 "size drift is only a warning before a rollout"

state "$api_ok" "$web_ok"
run scheduled 1 "a lost scale-to-zero cooldown is detected" FAKE_COOLDOWN=300
logs "reports the cooldown" "cooldown 300s (want 60s)"

state "$api_ok" "$web_ok"
run pre 1 "single revision mode is rejected" FAKE_MODE=Single

state "$api_ok" "$(rev web web--w2 100 2026-12-05T00:00:00+00:00 True 3 0.25 0.5Gi 0 2)"
run scheduled 1 "more replicas in total than the web maximum is detected"
logs "reports the replica count" "above the configured maximum 2"

state "$api_ok" "$web_ok" "$(rev web web--w0 0 2026-12-01T00:00:00+00:00 True 0 2 4Gi 0 2)"
run scheduled 1 "an oversized active revision is an unexpected allocation"
logs "reports the allocation" "above the approved limit 0.25 vCPU"

state "$api_ok" "$web_ok" "$(rev api api--a1 0 2026-12-01T00:00:00+00:00 False 1 0.25 0.5Gi 1 1)"
run post 1 "a deactivated revision still running replicas is detected"

state "$(rev api api--a2 100 2026-12-05T00:00:00+00:00 True 3 0.25 0.5Gi 1 1)" "$web_ok"
run scheduled 1 "more replicas than the configured maximum is detected"

state "$api_ok" "$(rev web web--w2 100 2026-12-05T00:00:00+00:00 True 0 0.25 0.5Gi 1 2)"
run post 1 "web min replicas drift (scale to zero lost) is detected"

status=0; env PATH="$work/bin:$PATH" FAKE_STATE="$work/state" RESOURCE_GROUP=rg API_APP=api WEB_APP=web bash scripts/check-revisions.sh nonsense > /dev/null 2>&1 || status=$?
if [[ $status -eq 2 ]]; then echo "ok   - rejects an unknown mode"; else echo "FAIL - unknown mode exit $status"; failures=$((failures + 1)); fi

# Runtime config parser
config_case() { # config_case <expected 0|1> <label> <file content>
  printf '%s\n' "$3" > "$work/runtime.env"; local status=0
  bash -c 'source scripts/lib/azure.sh; load_runtime_config "$1"' _ "$work/runtime.env" > /dev/null 2>&1 || status=$?
  if [[ $(( status != 0 )) -eq "$1" ]]; then echo "ok   - config: $2"; else echo "FAIL - config: $2 (exit $status)"; failures=$((failures + 1)); fi
}
good="$(grep -v '^#' infra/production-runtime.env)"
config_case 0 "the committed production config is valid" "$good"
config_case 1 "API min replicas 0 is refused (AlertWorker must keep running)" "${good/API_MIN_REPLICAS=1/API_MIN_REPLICAS=0}"
config_case 1 "an unsupported CPU size is refused" "${good/API_CPU=0.25/API_CPU=0.3}"
config_case 1 "unknown keys are refused" "$good"$'\nWEB_EXTRA=1'
config_case 1 "shell code is never executed" "$good"$'\nAPI_CPU=$(touch '"$work"'/pwned)'
[[ ! -e "$work/pwned" ]] || { echo "FAIL - config line was executed"; failures=$((failures + 1)); }
config_case 1 "a missing key is refused" "${good/WEB_COOLDOWN_SECONDS=60/}"
config_case 1 "CPU above the approved limit is refused" "${good/WEB_CPU=0.25/WEB_CPU=0.5}"
config_case 1 "memory above the approved limit is refused" "${good/API_MEMORY=0.5Gi/API_MEMORY=1Gi}"
config_case 1 "more web replicas than approved is refused" "${good/WEB_MAX_REPLICAS=2/WEB_MAX_REPLICAS=3}"
config_case 1 "an always-on web app is refused (scale to zero is approved)" "${good/WEB_MIN_REPLICAS=0/WEB_MIN_REPLICAS=1}"
config_case 1 "a longer cooldown than approved is refused" "${good/WEB_COOLDOWN_SECONDS=60/WEB_COOLDOWN_SECONDS=300}"
config_case 1 "a second API replica (a second AlertWorker) is refused" "${good/API_MAX_REPLICAS=1/API_MAX_REPLICAS=2}"

(( failures == 0 )) || { echo "$failures revision check test(s) failed" >&2; exit 1; }
echo "Revision check tests passed"
