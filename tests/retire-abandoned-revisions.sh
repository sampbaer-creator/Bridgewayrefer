#!/usr/bin/env bash
# Tests scripts/retire-abandoned-revisions.sh against the stateful fake `az` (nothing touches Azure).
set -Eeuo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
work="$(mktemp -d "${TMPDIR:-/tmp}/bridgeway-abandoned.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin"
cp tests/lib/fake-az "$work/bin/az"
printf '#!/usr/bin/env bash\nexit 0\n' > "$work/bin/sleep"
chmod +x "$work/bin/"*
failures=0
T=$'\t'
old="2026-11-01T00:00:00+00:00"; serving_time="2026-12-01T00:00:00+00:00"
recent="$(date -u -d '-10 minutes' +%Y-%m-%dT%H:%M:%S+00:00)"; future="$(date -u -d '+1 day' +%Y-%m-%dT%H:%M:%S+00:00)"
# rev <app> <name> <weight> <created> <active> <replicas> [label]
rev() { local label="${7:-}"; printf '%s\n' "$1$T$2$T$3$T$4$T$5$T$6${T}0.25${T}0.5Gi${T}0${T}2$T$label"; }
serving() { rev web web--s 100 "$serving_time" True 1 candidate; }
state() { printf '%s\n' "$@" > "$work/state"; }

run() { # run <expected exit> <label> <args...>
  local expected="$1" label="$2" status=0; shift 2
  env PATH="$work/bin:$PATH" FAKE_STATE="$work/state" FAKE_CALLS="$work/calls" AZ_RETRY_DELAY_SECONDS=0 RESOURCE_GROUP=rg \
    WATCH_REPORT="$work/report" bash scripts/retire-abandoned-revisions.sh "$@" > "$work/out" 2> "$work/err" || status=$?
  if [[ "$status" -eq "$expected" ]]; then echo "ok   - $label"; else
    echo "FAIL - $label: expected exit $expected, got $status"; sed 's/^/       /' "$work/out" "$work/err"; failures=$((failures + 1)); fi
}
expect() { # expect <label> <command...>
  if "${@:2}"; then echo "ok   -   $1"; else echo "FAIL -   $1"; sed 's/^/       /' "$work/out" "$work/err"; failures=$((failures + 1)); fi
}
active() { awk -F'\t' -v r="$1" '$2 == r { exit !($5 == "True") }' "$work/state"; }
no_deactivate() { ! grep -q 'revision deactivate' "$work/calls" 2>/dev/null; }

: > "$work/calls"; state "$(serving)" "$(rev web web--old 0 "$old" True 1)"
run 0 "find reports an old, unlabelled revision without traffic" find web
expect "prints serving and abandoned revision" grep -qx "web--s${T}web--old" "$work/out"
run 0 "retire stops it after re-checking" retire web web--s web--old
expect "the abandoned revision is inactive" eval '! active web--old'
expect "the serving revision is untouched" active web--s
expect "the stop is reported for the alert" grep -q "stopped abandoned revision web--old" "$work/report"

: > "$work/calls"; state "$(serving)" "$(rev web web--new 0 "$future" True 1)"
run 0 "a revision newer than the serving one (deployment in progress) is not abandoned" find web
expect "nothing reported" test ! -s "$work/out"
run 0 "retire refuses to stop it even when named" retire web web--s web--new
expect "it is still active" active web--new
expect "no deactivation was attempted" no_deactivate

: > "$work/calls"; state "$(serving)" "$(rev web web--held 0 "$old" True 1 rollback)"
run 0 "a labelled revision (held for rollback) is left alone" find web
expect "nothing reported" test ! -s "$work/out"
run 0 "retire leaves the labelled revision running" retire web web--s web--held
expect "no deactivation was attempted" no_deactivate

: > "$work/calls"; state "$(serving)" "$(rev web web--young 0 "$recent" True 1)"
run 0 "a revision created less than an hour ago is not judged yet" find web
expect "nothing reported" test ! -s "$work/out"

: > "$work/calls"; state "$(rev web web--s 50 "$serving_time" True 1)" "$(rev web web--old 50 "$old" True 1)"
run 0 "split traffic (rollback or canary) means nothing is judged" find web
expect "nothing reported" test ! -s "$work/out"
run 0 "retire does nothing while traffic is split" retire web web--s web--old
expect "no deactivation was attempted" no_deactivate

: > "$work/calls"; state "$(rev web web--s2 100 "$serving_time" True 1)" "$(rev web web--old 0 "$old" True 1)"
run 0 "retire does nothing when the serving revision changed since the first check" retire web web--s web--old
expect "no deactivation was attempted" no_deactivate

: > "$work/calls"; state "$(serving)" "$(rev web web--old 0 "$old" True 1)"
FAKE_DEACTIVATE_FAIL=web--old run 1 "a deactivation that fails is reported" retire web web--s web--old
: > "$work/calls"; state "$(serving)" "$(rev web web--old 0 "$old" True 1)"
FAKE_DEACTIVATE_NOOP=web--old VERIFY_TIMEOUT_SECONDS=0 run 1 "a revision that stays active is caught by verification" retire web web--s web--old

: > "$work/calls"; state "$(serving)" "$(rev web web--old 0 "$old" True 1)"
FAKE_FAIL_FIRST=2 run 0 "transient Azure errors are retried" find web
expect "still finds the abandoned revision" grep -q "web--old" "$work/out"

run 2 "bad usage is refused" retire web web--s

if [[ "$failures" -gt 0 ]]; then echo "$failures abandoned-revision test(s) failed"; exit 1; fi
echo "Abandoned revision tests passed"
