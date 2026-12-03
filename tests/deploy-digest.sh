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
case "$*" in
  *activeRevisionsMode*) echo Multiple ;;
  *"repository show-tags"*) echo "$MOCK_SHA" ;;
  *"repository show "*"--query digest"*) case "$*" in *bridgeway-api:*) echo "$MOCK_API_TAG_DIGEST" ;; *) echo "$MOCK_WEB_TAG_DIGEST" ;; esac ;;
  *"revision show"*healthState*) echo Healthy ;;
  *"revision show"*containers*image*) case "$*" in *"-n bridgeway-api "*) echo "$MOCK_API_RUNNING_IMAGE" ;; *) echo "$MOCK_WEB_RUNNING_IMAGE" ;; esac ;;
  *"revision show"*properties.fqdn*) echo candidate.example.test ;;
  *"revision show"*) echo 100 ;;
  *"revision list"*) printf 'old-revision\t100\n' ;;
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
  : > "$work/calls"
  status=0
  env -i PATH="$work/bin:$PATH" HOME="$HOME" TMPDIR="$work" MOCK_CALLS="$work/calls" MOCK_SHA="$sha" \
    MOCK_API_TAG_DIGEST="$api_digest" MOCK_WEB_TAG_DIGEST="$web_digest" MOCK_API_CAND="bridgeway-api--$cand_suffix" \
    MOCK_API_RUNNING_IMAGE="$acr/bridgeway-api@$api_digest" MOCK_WEB_RUNNING_IMAGE="$acr/bridgeway-web@$web_digest" \
    SHA="$sha" ACR_LOGIN_SERVER="$acr" ACR_NAME=acr RESOURCE_GROUP=rg API_APP=bridgeway-api WEB_APP=bridgeway-web \
    PUBLIC_ORIGIN="https://public.example.test" DEPLOYMENT_ID=t1 "${@:2}" \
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

if [[ "$failures" -ne 0 ]]; then echo "$failures deploy-script check(s) FAILED"; exit 1; fi
echo "Deploy script digest checks passed"
