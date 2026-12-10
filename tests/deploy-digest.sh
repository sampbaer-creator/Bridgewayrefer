#!/usr/bin/env bash
# Regression test for scripts/deploy-production.sh using a mocked `az`, `curl` and `sleep` (nothing touches Azure).
# Covers: unchanged tag-based rollout, digest-pinned rollout, tag drift, wrong running image, malformed digests.
set -Eeuo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
work="$(mktemp -d "${TMPDIR:-/tmp}/bw-deploy-test.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin"

cat > "$work/bin/az" <<'MOCK'
#!/usr/bin/env bash
echo "az $*" >> "$MOCK_CALLS"
app=""; prev=""; for a in "$@"; do [[ "$prev" == -n ]] && app="$a"; prev="$a"; done
promoted() { grep -q "ingress traffic set -n $app " "$MOCK_CALLS"; }
serving() { if promoted; then echo "$app--$MOCK_CAND_SUFFIX"; else echo "$app--old"; fi; }
settings() { if [[ "$app" == bridgeway-api ]]; then echo "${MOCK_API_SETTINGS:-0.25 0.5Gi 1 1}"; else echo "${MOCK_WEB_SETTINGS:-0.25 0.5Gi 1 2}"; fi; }
cooldown() { if [[ -n "${MOCK_COOLDOWN_INITIAL:-}" ]] && ! grep -q "^az rest " "$MOCK_CALLS"; then echo "$MOCK_COOLDOWN_INITIAL"; else echo "${MOCK_COOLDOWN:-60}"; fi; }
case "$*" in
  # check-revisions.sh (read-only)
  *activeRevisionsMode*cooldownPeriod*) printf 'Multiple\t%s\n' "$(cooldown)" ;;
  *"revision list"*"[?properties.active].[name"*)
    read -r cpu mem min max <<< "$(settings)"
    printf '%s\t100\t2026-12-05T00:00:00+00:00\t1\t%s\t%s\t%s\t%s\n' "$(serving)" "$cpu" "$mem" "$min" "$max"
    [[ -z "${MOCK_PRE_NEWER:-}" ]] || printf '%s--inflight\t0\t2026-12-09T00:00:00+00:00\t1\t%s\t%s\t%s\t%s\n' "$app" "$cpu" "$mem" "$min" "$max" ;;
  *"revision list"*"[?!properties.active"*) ;;
  # retire-nonserving-revisions.sh
  *"revision list"*trafficWeight==*) printf '%s--old\t2026-12-01T00:00:00+00:00\n' "$app" ;;
  *"revision list"*"properties.active || properties.replicas"*) [[ -z "${MOCK_DEACTIVATE_FAIL:-}" ]] || printf '%s--old\tTrue\t1\n' "$app" ;;
  *"revision show"*createdTime*) echo 2026-12-10T00:00:00+00:00 ;;
  *"revision deactivate"*"--old"*) [[ -z "${MOCK_DEACTIVATE_FAIL:-}" ]] || exit 1 ;;
  # deploy-production.sh
  *activeRevisionsMode*) echo Multiple ;;
  *"revision show"*resources.cpu*) settings | tr ' ' '\t' ;;
  *"containerapp show"*cooldownPeriod*) cooldown ;;
  *"containerapp show"*latestRevision*) echo "${MOCK_FOLLOWS_LATEST:-0}" ;;
  *"containerapp show"*"--query id"*) echo "/subscriptions/0000/resourceGroups/rg/providers/Microsoft.App/containerApps/$app" ;;
  *"containerapp show"*provisioningState*) echo Succeeded ;;
  "rest --method patch"*) ;;
  *"repository show-tags"*) echo "$MOCK_SHA" ;;
  *"repository show "*"--query digest"*) case "$*" in *bridgeway-api:*) echo "$MOCK_API_TAG_DIGEST" ;; *) echo "$MOCK_WEB_TAG_DIGEST" ;; esac ;;
  *"revision show"*healthState*) echo Healthy ;;
  *"revision show"*containers*image*) case "$*" in *"-n bridgeway-api "*) echo "$MOCK_API_RUNNING_IMAGE" ;; *) echo "$MOCK_WEB_RUNNING_IMAGE" ;; esac ;;
  *"revision show"*properties.fqdn*) echo candidate.example.test ;;
  *"revision show"*) echo 100 ;;
  *"revision list"*) printf '%s--old\t100\n' "$app" ;;
  *"revision label add"*|*"containerapp update"*|*"ingress traffic set"*|*"revision deactivate"*) ;;
  *"containerapp show"*ingress.fqdn*) echo bridgeway-web.env.example.test ;;
  *) echo "unexpected az call: $*" >&2; exit 1 ;;
esac
MOCK
cat > "$work/bin/curl" <<'MOCK'
#!/usr/bin/env bash
out=""; url=""
while [[ $# -gt 0 ]]; do case "$1" in --output) out="$2"; shift 2 ;; -*) shift ;; *) url="$1"; shift ;; esac; done
case "$url" in
  */health/cosmos) echo "{\"status\":\"connected\",\"revision\":\"$MOCK_API_CAND\"}" > "$out" ;;
  */robots.txt) echo "Sitemap: https://example.test/sitemap.xml" > "$out" ;;
  *) echo ok > "$out" ;;
esac
MOCK
printf '#!/usr/bin/env bash\nexit 0\n' > "$work/bin/sleep"
chmod +x "$work/bin/"*

sha="0123456789abcdef0123456789abcdef01234567"
api_digest="sha256:$(printf 'a%.0s' {1..64})"; web_digest="sha256:$(printf 'b%.0s' {1..64})"
acr="registry.example.test"
cand_suffix="s${sha:0:8}at1"
failures=0

run_deploy() { # run_deploy <name> [VAR=value ...] ; sets $status, leaves calls in $work/calls
  : > "$work/calls"; rm -f "$work/cleanup-report"
  status=0
  env -i PATH="$work/bin:$PATH" HOME="$HOME" TMPDIR="$work" MOCK_CALLS="$work/calls" MOCK_SHA="$sha" \
    MOCK_API_TAG_DIGEST="$api_digest" MOCK_WEB_TAG_DIGEST="$web_digest" MOCK_API_CAND="bridgeway-api--$cand_suffix" \
    MOCK_API_RUNNING_IMAGE="$acr/bridgeway-api@$api_digest" MOCK_WEB_RUNNING_IMAGE="$acr/bridgeway-web@$web_digest" \
    SHA="$sha" ACR_LOGIN_SERVER="$acr" ACR_NAME=acr RESOURCE_GROUP=rg API_APP=bridgeway-api WEB_APP=bridgeway-web \
    PUBLIC_ORIGIN="https://public.example.test" DEPLOYMENT_ID=t1 MOCK_CAND_SUFFIX="$cand_suffix" \
    AZ_RETRY_DELAY_SECONDS=0 VERIFY_TIMEOUT_SECONDS=0 REVISION_CLEANUP_REPORT="$work/cleanup-report" "${@:2}" \
    bash scripts/deploy-production.sh > "$work/log" 2>&1 || status=$?
}
check() { # check <label> <condition: 0 = true>
  if [[ "$2" -eq 0 ]]; then echo "ok   - $1"; else echo "FAIL - $1"; sed 's/^/       /' "$work/log" | tail -12; failures=$((failures + 1)); fi
}
has() { grep -Fq -- "$1" "$work/calls"; }

run_deploy tag-mode
check "tag mode: rollout succeeds" "$([[ $status -eq 0 ]] && echo 0 || echo 1)"
check "tag mode: API deployed by tag (unchanged behaviour)" "$(has "--image $acr/bridgeway-api:$sha" && echo 0 || echo 1)"
check "tag mode: web deployed by tag (unchanged behaviour)" "$(has "--image $acr/bridgeway-web:$sha" && echo 0 || echo 1)"
check "tag mode: no digest lookups" "$(has "--query digest" && echo 1 || echo 0)"

run_deploy digest-mode API_IMAGE_DIGEST="$api_digest" WEB_IMAGE_DIGEST="$web_digest"
check "digest mode: rollout succeeds" "$([[ $status -eq 0 ]] && echo 0 || echo 1)"
check "digest mode: API deployed by digest" "$(has "--image $acr/bridgeway-api@$api_digest" && echo 0 || echo 1)"
check "digest mode: web deployed by digest" "$(has "--image $acr/bridgeway-web@$web_digest" && echo 0 || echo 1)"
check "digest mode: both apps promoted" "$([[ $(grep -c 'ingress traffic set.*--revision-weight bridgeway-.*--' "$work/calls") -ge 2 ]] && echo 0 || echo 1)"

run_deploy tag-drift API_IMAGE_DIGEST="$api_digest" WEB_IMAGE_DIGEST="$web_digest" MOCK_API_TAG_DIGEST="sha256:$(printf 'c%.0s' {1..64})"
check "tag drift: rollout aborts" "$([[ $status -ne 0 ]] && echo 0 || echo 1)"
check "tag drift: nothing was updated or promoted" "$(has "containerapp update" && echo 1 || { has "ingress traffic set" && echo 1 || echo 0; })"

run_deploy wrong-image API_IMAGE_DIGEST="$api_digest" WEB_IMAGE_DIGEST="$web_digest" MOCK_API_RUNNING_IMAGE="$acr/bridgeway-api:something-else"
check "wrong running image: rollout aborts" "$([[ $status -ne 0 ]] && echo 0 || echo 1)"
check "wrong running image: traffic never promoted" "$(has "ingress traffic set" && echo 1 || echo 0)"
check "wrong running image: candidate deactivated" "$(has "revision deactivate" && echo 0 || echo 1)"

run_deploy one-digest API_IMAGE_DIGEST="$api_digest"
check "only one digest: rejected before any Azure call" "$([[ $status -ne 0 && ! -s "$work/calls" ]] && echo 0 || echo 1)"
run_deploy malformed-digest API_IMAGE_DIGEST="sha256:short" WEB_IMAGE_DIGEST="$web_digest"
check "malformed digest: rejected before any Azure call" "$([[ $status -ne 0 && ! -s "$work/calls" ]] && echo 0 || echo 1)"

# Runtime settings, cooldown persistence and revision checks
run_deploy runtime-settings
check "runtime: API candidate gets 0.25 vCPU, 0.5Gi and exactly one replica" "$(has "--cpu 0.25 --memory 0.5Gi --min-replicas 1 --max-replicas 1" && echo 0 || echo 1)"
check "runtime: web candidate keeps 1 to 2 replicas (always on)" "$(has "--cpu 0.25 --memory 0.5Gi --min-replicas 1 --max-replicas 2" && echo 0 || echo 1)"
check "runtime: cooldown already set, so no extra revision is created" "$(has "az rest" && echo 1 || echo 0)"
check "runtime: pre-deployment revision check ran first" "$(head -3 "$work/calls" | grep -q 'activeRevisionsMode' && echo 0 || echo 1)"
check "runtime: old revisions retired and post check clean" "$([[ $status -eq 0 && ! -s "$work/cleanup-report" ]] && has "revision deactivate -n bridgeway-api -g rg --revision bridgeway-api--old" && echo 0 || echo 1)"

run_deploy cooldown-bootstrap MOCK_COOLDOWN_INITIAL=300
check "cooldown: rollout succeeds when the cooldown must be set" "$([[ $status -eq 0 ]] && echo 0 || echo 1)"
check "cooldown: set by a merge patch on the web app only" "$(grep -q 'az rest --method patch --url https://management.azure.com/subscriptions/0000/resourceGroups/rg/providers/Microsoft.App/containerApps/bridgeway-web?api-version=2025-07-01' "$work/calls" && grep -q '"cooldownPeriod":60' "$work/calls" && echo 0 || echo 1)"
check "cooldown: patch happens before the web candidate is staged" "$(awk '/^az rest/{r=NR} /containerapp update -n bridgeway-web/{u=NR} END{exit !(r && u && r<u)}' "$work/calls" && echo 0 || echo 1)"

run_deploy follows-latest MOCK_COOLDOWN_INITIAL=300 MOCK_FOLLOWS_LATEST=1
check "cooldown: refused when web traffic follows the latest revision" "$([[ $status -ne 0 ]] && ! has "az rest" && ! has "ingress traffic set" && echo 0 || echo 1)"

run_deploy settings-mismatch MOCK_WEB_SETTINGS="0.5 1Gi 1 2"
check "settings mismatch: rollout aborts before promotion" "$([[ $status -ne 0 ]] && ! has "ingress traffic set" && echo 0 || echo 1)"

run_deploy deployment-in-flight MOCK_PRE_NEWER=1
check "pre-check: a newer in-flight candidate blocks the rollout before any change" "$([[ $status -ne 0 ]] && ! has "containerapp update" && ! has "revision deactivate" && echo 0 || echo 1)"

run_deploy cleanup-fails MOCK_DEACTIVATE_FAIL=1
check "cleanup failure: healthy deployment is kept (exit 0)" "$([[ $status -eq 0 ]] && echo 0 || echo 1)"
check "cleanup failure: no rollback after promotion" "$([[ $(grep -c 'ingress traffic set' "$work/calls") -eq 2 ]] && echo 0 || echo 1)"
check "cleanup failure: reported for the workflow to fail visibly" "$([[ -s "$work/cleanup-report" ]] && echo 0 || echo 1)"

if [[ "$failures" -ne 0 ]]; then echo "$failures deploy-script check(s) FAILED"; exit 1; fi
echo "Deploy script digest checks passed"
