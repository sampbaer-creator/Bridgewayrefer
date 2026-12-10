#!/usr/bin/env bash
# Tests scripts/retire-nonserving-revisions.sh against a stateful fake `az` (nothing touches Azure).
set -Eeuo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
work="$(mktemp -d "${TMPDIR:-/tmp}/bridgeway-retire.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin"
cp tests/lib/fake-az "$work/bin/az"
printf '#!/usr/bin/env bash\nexit 0\n' > "$work/bin/sleep"
chmod +x "$work/bin/"*
failures=0

T=$'\t'
row() { echo "api${T}$1${T}$2${T}$3${T}$4${T}$5${T}0.25${T}0.5Gi${T}1${T}1"; } # row <name> <weight> <created> <active> <replicas>
state() { printf '%s\n' "$@" > "$work/state"; rm -f "$work/state.fails"; }
active_of() { awk -F'\t' -v r="$1" '$2 == r { print $5 }' "$work/state"; }

run() { # run <expected exit> <label> [VAR=value ...]
  local expected="$1" label="$2" status=0; shift 2
  : > "$work/calls"; rm -f "$work/report"
  env PATH="$work/bin:$PATH" FAKE_STATE="$work/state" FAKE_CALLS="$work/calls" AZ_RETRY_DELAY_SECONDS=0 \
    VERIFY_TIMEOUT_SECONDS=0 REVISION_CLEANUP_REPORT="$work/report" "$@" \
    bash scripts/retire-nonserving-revisions.sh api group api--current > "$work/log" 2>&1 || status=$?
  if [[ "$status" -eq "$expected" ]]; then echo "ok   - $label (exit $status)"; else
    echo "FAIL - $label: expected exit $expected, got $status"; sed 's/^/       /' "$work/log"; failures=$((failures + 1)); fi
}
expect() { if eval "$2"; then echo "ok   -   $1"; else echo "FAIL -   $1"; sed 's/^/       /' "$work/log"; failures=$((failures + 1)); fi; }

old1="$(row api--old-one 0 2026-12-01T00:00:00+00:00 True 1)"
old2="$(row api--old-two 0 2026-12-02T00:00:00+00:00 True 1)"
current="$(row api--current 100 2026-12-03T00:00:00+00:00 True 1)"
newer="$(row api--newer 0 2026-12-04T00:00:00+00:00 True 1)"

state "$old1" "$old2" "$current"
run 0 "stops every older non-serving revision and verifies the result"
expect "both old revisions stopped" '[[ $(active_of api--old-one) == False && $(active_of api--old-two) == False ]]'
expect "serving revision untouched" '! grep -q -- "deactivate.*--revision api--current" "$work/calls" && [[ $(active_of api--current) == True ]]'
expect "no failure report" '[[ ! -s "$work/report" ]]'

state "$old1" "$(row api--current 50 2026-12-03T00:00:00+00:00 True 1)" "$(row api--other 50 2026-12-02T00:00:00+00:00 True 1)"
run 2 "refuses when the serving revision does not hold 100% of traffic"
expect "nothing deactivated" '! grep -q deactivate "$work/calls"'
expect "refusal reported" 'grep -q "Refusing cleanup" "$work/report"'

state "$current" "$(row other--intruder 0 2026-12-01T00:00:00+00:00 True 1)"
run 1 "rejects a revision whose name does not belong to the app"
expect "unexpected revision not deactivated" '! grep -q deactivate "$work/calls"'

state "$old1" "$old2" "$current"
run 0 "retries transient Azure failures" FAKE_FAIL_FIRST=3
expect "both old revisions stopped after retries" '[[ $(active_of api--old-one) == False && $(active_of api--old-two) == False ]]'

state "$old1" "$current" "$newer"
run 1 "never touches a revision newer than the serving one"
expect "older revision stopped" '[[ $(active_of api--old-one) == False ]]'
expect "newer revision left running" '[[ $(active_of api--newer) == True ]] && ! grep -q -- "--revision api--newer" "$work/calls"'
expect "newer revision reported" 'grep -q "newer than the serving revision" "$work/report"'

state "$old1" "$old2" "$current"
run 1 "reports a revision that cannot be stopped" FAKE_DEACTIVATE_FAIL=api--old-one
expect "the other old revision is still stopped" '[[ $(active_of api--old-two) == False ]]'
expect "failure reported" 'grep -q "Could not stop api--old-one" "$work/report"'

state "$old1" "$current"
run 1 "verification catches a revision that stays active" FAKE_DEACTIVATE_NOOP=api--old-one
expect "verification failure reported" 'grep -q "not verified" "$work/report"'

state "$old1" "$old2" "$current"
run 2 "stops when traffic moves away from the serving revision mid-cleanup" FAKE_SHIFT_AFTER_DEACTIVATE="api--current 0"
expect "only the first revision was stopped" '[[ $(grep -c deactivate "$work/calls") -eq 1 ]]'

state "$(row api--old-one 0 2026-12-01T00:00:00+00:00 False 1)" "$current"
run 1 "verification catches a deactivated revision still running replicas"

state "$current"
run 0 "nothing to clean up"
expect "no deactivation calls" '! grep -q deactivate "$work/calls"'

run_bad_keep() { local status=0; env PATH="$work/bin:$PATH" FAKE_STATE="$work/state" bash scripts/retire-nonserving-revisions.sh api group web--current > "$work/log" 2>&1 || status=$?; [[ $status -eq 2 ]]; }
if run_bad_keep; then echo "ok   - refuses a serving revision from another app"; else echo "FAIL - accepted a revision from another app"; failures=$((failures + 1)); fi

(( failures == 0 )) || { echo "$failures revision cleanup test(s) failed" >&2; exit 1; }
echo "Rollout worker cleanup checks passed"
