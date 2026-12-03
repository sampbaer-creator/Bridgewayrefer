#!/usr/bin/env bash
# Proves the CI security gates really fail when they should. Runs offline and fast.
#   - dotnet-vulnerability-gate.mjs: pass/fail matrix on fixture reports
#   - require-success.mjs: the final gate job
#   - gitleaks (if installed): a seeded synthetic secret must fail, clean content must pass
# A gate that cannot fail is worse than no gate, so this runs in CI on every verification.
set -Eeuo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
gate="$root/scripts/ci/dotnet-vulnerability-gate.mjs"
work="$(mktemp -d "${TMPDIR:-/tmp}/bw-gates.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
failures=0

expect() { # expect <0|1> <label> <command...>
  local want="$1" label="$2"; shift 2
  local got=0; "$@" >"$work/out" 2>&1 || got=$?
  if [[ "$got" -eq "$want" ]]; then echo "ok   - $label"; else echo "FAIL - $label (exit $got, wanted $want)"; sed 's/^/       /' "$work/out" | head -8; failures=$((failures + 1)); fi
}

report() { # report <file> <package-array-json-for-topLevel> <transitive-array-json>
  printf '{"version":1,"projects":[{"path":"x.csproj","frameworks":[{"framework":"net10.0","topLevelPackages":%s,"transitivePackages":%s}]}]}' "$2" "$3" > "$1"
}
vuln='[{"id":"Some.Package","requestedVersion":"1.0.0","resolvedVersion":"1.0.0","vulnerabilities":[{"severity":"%s","advisoryurl":"https://github.com/advisories/GHSA-test-0001"}]}]'

report "$work/clean.json" '[]' '[]'
report "$work/high.json" "$(printf "$vuln" High)" '[]'
report "$work/critical-transitive.json" '[]' "$(printf "$vuln" Critical)"
report "$work/moderate.json" "$(printf "$vuln" Moderate)" '[]'
report "$work/unknown-severity.json" "$(printf "$vuln" Weird)" '[]'
echo 'this is not json' > "$work/garbage.json"
echo '{"version":1,"problems":[{"level":"Error","text":"source unreachable"}],"projects":[]}' > "$work/problem.json"
echo '{"exceptions":[{"id":"GHSA-test-0001","reason":"awaiting vendor fix","expires":"2099-01-01"}]}' > "$work/exc-valid.json"
echo '{"exceptions":[{"id":"GHSA-test-0001","reason":"awaiting vendor fix","expires":"2020-01-01"}]}' > "$work/exc-expired.json"
echo '{"exceptions":[{"id":"GHSA-test-0001"}]}' > "$work/exc-incomplete.json"
none="$work/none.json"

expect 0 "clean report passes"                          node "$gate" --exceptions "$none" --input "$work/clean.json"
expect 1 "direct High vulnerability fails"              node "$gate" --exceptions "$none" --input "$work/high.json"
expect 1 "transitive Critical vulnerability fails"      node "$gate" --exceptions "$none" --input "$work/critical-transitive.json"
expect 0 "Moderate passes at the default High threshold" node "$gate" --exceptions "$none" --input "$work/moderate.json"
expect 1 "Moderate fails at a Moderate threshold"       node "$gate" --exceptions "$none" --threshold moderate --input "$work/moderate.json"
expect 1 "unrecognised severity is treated as Critical" node "$gate" --exceptions "$none" --input "$work/unknown-severity.json"
expect 1 "non-JSON output fails closed"                 node "$gate" --exceptions "$none" --input "$work/garbage.json"
expect 1 "reported check errors fail closed"            node "$gate" --exceptions "$none" --input "$work/problem.json"
expect 1 "missing input file fails closed"              node "$gate" --exceptions "$none" --input "$work/does-not-exist.json"
expect 0 "valid unexpired exception is honoured"        node "$gate" --exceptions "$work/exc-valid.json" --input "$work/high.json"
expect 1 "expired exception no longer applies"          node "$gate" --exceptions "$work/exc-expired.json" --input "$work/high.json"
expect 1 "expired exception is judged by --today"       node "$gate" --exceptions "$work/exc-valid.json" --today 2100-01-01 --input "$work/high.json"
expect 1 "incomplete exception entry is rejected"       node "$gate" --exceptions "$work/exc-incomplete.json" --input "$work/high.json"
expect 1 "no input or project is an error"              node "$gate" --exceptions "$none"

# canary: a clean result is only trusted if the check can see a known vulnerability
report "$work/canary-ok.json" "$(printf "$vuln" High | sed 's/Some.Package/Newtonsoft.Json/')" '[]'
report "$work/canary-blind.json" '[]' '[]'
report "$work/canary-wrong-package.json" "$(printf "$vuln" High)" '[]'
report "$work/canary-low.json" "$(printf "$vuln" Low | sed 's/Some.Package/Newtonsoft.Json/')" '[]'
expect 0 "canary detected: a clean report is trusted"           node "$gate" --exceptions "$none" --canary-input "$work/canary-ok.json" --input "$work/clean.json"
expect 1 "canary NOT detected: fails closed on a clean report"  node "$gate" --exceptions "$none" --canary-input "$work/canary-blind.json" --input "$work/clean.json"
expect 1 "canary report for another package does not count"     node "$gate" --exceptions "$none" --canary-input "$work/canary-wrong-package.json" --input "$work/clean.json"
expect 1 "canary below High severity does not count"            node "$gate" --exceptions "$none" --canary-input "$work/canary-low.json" --input "$work/clean.json"
expect 1 "unreadable canary report fails closed"                node "$gate" --exceptions "$none" --canary-input "$work/garbage.json" --input "$work/clean.json"
expect 1 "canary seen but a real High finding still fails"      node "$gate" --exceptions "$none" --canary-input "$work/canary-ok.json" --input "$work/high.json"

# trivy-db-fresh.mjs: a scan on a stale vulnerability database must not count
fresh="$root/scripts/ci/trivy-db-fresh.mjs"
now_json() { node -e "console.log(JSON.stringify({VulnerabilityDB:{UpdatedAt:new Date(Date.now()-$1*3600000).toISOString()}}))"; }
now_json 2   > "$work/db-fresh.json";  now_json 200 > "$work/db-stale.json"
echo '{"Version":"0.77.0"}' > "$work/db-missing.json"
expect 0 "trivy database 2h old is accepted"            bash -c "node '$fresh' < '$work/db-fresh.json'"
expect 1 "trivy database 200h old is rejected"          bash -c "node '$fresh' < '$work/db-stale.json'"
expect 1 "missing database timestamp is rejected"       bash -c "node '$fresh' < '$work/db-missing.json'"
expect 1 "garbage input is rejected"                    bash -c "node '$fresh' < '$work/garbage.json'"
expect 1 "age limit of 0 hours rejects even a fresh db"  bash -c "node '$fresh' 0 < '$work/db-fresh.json'"
expect 0 "a custom limit of 300 hours accepts 200h"     bash -c "node '$fresh' 300 < '$work/db-stale.json'"

# require-success.mjs: the final gate must fail unless every needed job succeeded
rs="$root/scripts/ci/require-success.mjs"
expect 0 "gate passes when every job succeeded"          env RESULTS='{"a":{"result":"success"},"b":{"result":"success"}}' node "$rs"
expect 1 "gate fails when a job failed"                  env RESULTS='{"a":{"result":"success"},"b":{"result":"failure"}}' node "$rs"
expect 1 "gate fails when a job was skipped"             env RESULTS='{"a":{"result":"success"},"b":{"result":"skipped"}}' node "$rs"
expect 1 "gate fails when a job was cancelled"           env RESULTS='{"a":{"result":"cancelled"}}' node "$rs"
expect 1 "gate fails on an empty needs object"           env RESULTS='{}' node "$rs"
expect 1 "gate fails on malformed input"                 env RESULTS='nope' node "$rs"
expect 1 "gate fails when RESULTS is missing"            env -u RESULTS node "$rs"

if command -v gitleaks >/dev/null 2>&1; then
  seed="$work/seed"; mkdir "$seed"
  # Synthetic token shaped like a GitHub PAT; not a real credential.
  printf 'const token = "ghp_%s";\n' "$(node -e "process.stdout.write([...Array(36)].map(()=>'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(Math.random()*36)]).join(''))")" > "$seed/leak.js"
  expect 1 "gitleaks fails on a seeded synthetic secret"  gitleaks dir "$seed" --no-banner --redact -l error
  mkdir "$work/clean-dir"; echo 'const greeting = "hello";' > "$work/clean-dir/ok.js"
  expect 0 "gitleaks passes on clean content"             gitleaks dir "$work/clean-dir" --no-banner --redact -l error
else
  echo "skip - gitleaks not installed; seeded-secret canary not run"
  [[ "${REQUIRE_GITLEAKS:-0}" == "1" ]] && { echo "FAIL - REQUIRE_GITLEAKS=1 but gitleaks is missing"; failures=$((failures + 1)); }
fi

if [[ "$failures" -ne 0 ]]; then echo "$failures gate self-test(s) FAILED"; exit 1; fi
echo "All CI gate self-tests passed"
