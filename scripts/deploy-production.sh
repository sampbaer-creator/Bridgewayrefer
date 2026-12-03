#!/usr/bin/env bash
# Staged production rollout for bridgeway-api and bridgeway-web (Azure Container Apps).
#
# Order: stage API candidate -> stage web candidate (pointed at the candidate API) ->
# smoke the pair through labelled URLs -> promote both -> public smoke.
# Any failure after staging restores the previous traffic weights and deactivates the candidates.
#
# Required env: SHA, ACR_LOGIN_SERVER, ACR_NAME, RESOURCE_GROUP, API_APP, WEB_APP, PUBLIC_ORIGIN
# Optional env: API_IMAGE_DIGEST and WEB_IMAGE_DIGEST (both or neither, "sha256:<64 hex>").
#   When set, the exact image bytes that were scanned are deployed by digest ("repo@sha256:..."), the digest is
#   re-checked against the SHA tag in ACR just before rollout, and each candidate revision must report that image.
#   When unset, behaviour is unchanged and the images are deployed by the "$SHA" tag.
# Prerequisite: both apps must run in "multiple" revision mode so candidates can be labelled.
set -Eeuo pipefail

: "${SHA:?}" "${ACR_LOGIN_SERVER:?}" "${ACR_NAME:?}" "${RESOURCE_GROUP:?}" "${API_APP:?}" "${WEB_APP:?}" "${PUBLIC_ORIGIN:?}"
API_DIGEST="${API_IMAGE_DIGEST:-}"; WEB_DIGEST="${WEB_IMAGE_DIGEST:-}"
if [[ -n "$API_DIGEST" || -n "$WEB_DIGEST" ]]; then
  for digest in "$API_DIGEST" "$WEB_DIGEST"; do
    [[ "$digest" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "[rollout] API_IMAGE_DIGEST and WEB_IMAGE_DIGEST must both be set to sha256:<64 hex> (got '${digest}')" >&2; exit 1; }
  done
fi
API_IMAGE="$ACR_LOGIN_SERVER/bridgeway-api:$SHA"; WEB_IMAGE="$ACR_LOGIN_SERVER/bridgeway-web:$SHA"
[[ -z "$API_DIGEST" ]] || { API_IMAGE="$ACR_LOGIN_SERVER/bridgeway-api@$API_DIGEST"; WEB_IMAGE="$ACR_LOGIN_SERVER/bridgeway-web@$WEB_DIGEST"; }
SHORT="${SHA:0:8}"
REV_SUFFIX="s${SHORT}a${DEPLOYMENT_ID:-${GITHUB_RUN_ID:-manual}-${GITHUB_RUN_ATTEMPT:-1}}"
CAND_LABEL="candidate"
# Azure Container Apps revision names separate the app name and suffix with "--".
API_CAND="${API_APP}--${REV_SUFFIX}"
WEB_CAND="${WEB_APP}--${REV_SUFFIX}"
WORK="$(mktemp -d)"
PREV_API="$WORK/prev-api.tsv"
PREV_WEB="$WORK/prev-web.tsv"
PROMOTED=0

log() { echo "[rollout] $*"; }

# Snapshot "<revision> <weight>" for every serving revision.
snapshot() {
  az containerapp revision list -n "$1" -g "$RESOURCE_GROUP" \
    --query "[?properties.trafficWeight>\`0\`].[name,properties.trafficWeight]" -o tsv > "$2"
  [ -s "$2" ] || { log "No serving revisions found for $1"; exit 1; }
}

restore_previous() {
  log "Restoring previous traffic weights"
  for pair in "$API_APP:$PREV_API" "$WEB_APP:$PREV_WEB"; do
    app="${pair%%:*}"; file="${pair#*:}"
    args=(); while read -r rev weight; do args+=(--revision-weight "$rev=$weight"); done < "$file"
    az containerapp ingress traffic set -n "$app" -g "$RESOURCE_GROUP" "${args[@]}" || log "Could not restore $app traffic; restore manually from $file"
  done
  for cand in "$API_CAND:$API_APP" "$WEB_CAND:$WEB_APP"; do
    rev="${cand%%:*}"; app="${cand#*:}"
    if ! grep -q "^$rev"$'\t' "$( [ "$app" = "$API_APP" ] && echo "$PREV_API" || echo "$PREV_WEB")" 2>/dev/null; then
      az containerapp revision deactivate -n "$app" -g "$RESOURCE_GROUP" --revision "$rev" || true
    fi
  done
}

on_exit() {
  status=$?
  if [ "$status" -ne 0 ] && [ "$PROMOTED" -eq 1 ]; then restore_previous; fi
  if [ "$status" -ne 0 ] && [ "$PROMOTED" -eq 0 ]; then
    log "Failed before promotion; previous traffic was never changed. Deactivating candidates."
    az containerapp revision deactivate -n "$API_APP" -g "$RESOURCE_GROUP" --revision "$API_CAND" 2>/dev/null || true
    az containerapp revision deactivate -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision "$WEB_CAND" 2>/dev/null || true
  fi
  rm -rf "$WORK"
  exit "$status"
}
trap on_exit EXIT
trap 'log "Deployment command failed at line ${LINENO} (exit $?)"' ERR

smoke_check() {
  local url="$1" expected="${2:-}"
  local response="$WORK/smoke-response"
  log "Checking $url"
  curl --fail --silent --show-error --max-time 30 --output "$response" "$url" || return 1
  if [[ -n "$expected" ]] && ! grep -Fq -- "$expected" "$response"; then
    log "Unexpected response from $url (missing $expected)"
    return 1
  fi
  log "Passed $url"
}

wait_healthy() {
  for _ in $(seq 1 60); do
    state=$(az containerapp revision show -n "$1" -g "$RESOURCE_GROUP" --revision "$2" --query properties.healthState -o tsv 2>/dev/null || echo "")
    [ "$state" = "Healthy" ] && return 0
    sleep 10
  done
  log "Revision $2 never became Healthy (last state: ${state:-unknown})"; return 1
}

# Precondition: multiple revision mode on both apps.
for app in "$API_APP" "$WEB_APP"; do
  mode=$(az containerapp show -n "$app" -g "$RESOURCE_GROUP" --query properties.configuration.activeRevisionsMode -o tsv)
  [ "$mode" = "Multiple" ] || { log "$app is in $mode mode; switch it to multiple before using this workflow."; exit 1; }
done

# Precondition: both images exist for this commit.
for repo in bridgeway-api bridgeway-web; do
  az acr repository show-tags -n "$ACR_NAME" --repository "$repo" -o tsv | grep -qx "$SHA" \
    || { log "Image $repo:$SHA is missing from ACR"; exit 1; }
done

# Digest mode: the tag must still point at the bytes that were scanned. A moved tag aborts before anything changes.
if [[ -n "$API_DIGEST" ]]; then
  for pair in "bridgeway-api:$API_DIGEST" "bridgeway-web:$WEB_DIGEST"; do
    repo="${pair%%:*}"; expected="${pair#*:}"
    actual="$(az acr repository show -n "$ACR_NAME" --image "$repo:$SHA" --query digest -o tsv)"
    [ "$actual" = "$expected" ] || { log "Tag $repo:$SHA now points at $actual, not the scanned $expected. Aborting."; exit 1; }
  done
  log "Deploying by digest: $API_IMAGE and $WEB_IMAGE"
fi

# Digest mode: confirm a candidate revision runs exactly the intended image.
verify_revision_image() { # verify_revision_image <app> <revision> <expected image>
  [[ -n "$API_DIGEST" ]] || return 0
  local actual
  actual="$(az containerapp revision show -n "$1" -g "$RESOURCE_GROUP" --revision "$2" --query "properties.template.containers[0].image" -o tsv)"
  [ "$actual" = "$3" ] || { log "Revision $2 runs '$actual', expected '$3'"; return 1; }
  log "Revision $2 runs the expected image"
}

snapshot "$API_APP" "$PREV_API"
snapshot "$WEB_APP" "$PREV_WEB"
log "Previous API traffic: $(tr '\n' ' ' < "$PREV_API")"
log "Previous web traffic: $(tr '\n' ' ' < "$PREV_WEB")"

# 1. Stage the API using the existing replica settings.
log "Staging API candidate $API_CAND"
az containerapp update -n "$API_APP" -g "$RESOURCE_GROUP" \
  --image "$API_IMAGE" --revision-suffix "$REV_SUFFIX" \
  -o none
wait_healthy "$API_APP" "$API_CAND"
verify_revision_image "$API_APP" "$API_CAND" "$API_IMAGE"
az containerapp revision label add -n "$API_APP" -g "$RESOURCE_GROUP" --revision "$API_CAND" --label "$CAND_LABEL" -o none --yes
API_CAND_ORIGIN="$(az containerapp revision show -n "$API_APP" -g "$RESOURCE_GROUP" --revision "$API_CAND" --query properties.fqdn -o tsv)"
log "Candidate API origin: $API_CAND_ORIGIN"

# 2. Web candidate: points at the candidate API, so the pair is tested together.
log "Staging web candidate $WEB_CAND against the candidate API"
az containerapp update -n "$WEB_APP" -g "$RESOURCE_GROUP" \
  --image "$WEB_IMAGE" --revision-suffix "$REV_SUFFIX" \
  --set-env-vars "BRIDGEWAYREFER_API_ORIGIN=https://$API_CAND_ORIGIN" -o none
wait_healthy "$WEB_APP" "$WEB_CAND"
verify_revision_image "$WEB_APP" "$WEB_CAND" "$WEB_IMAGE"
az containerapp revision label add -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision "$WEB_CAND" --label "$CAND_LABEL" -o none --yes
WEB_APP_FQDN="$(az containerapp show -n "$WEB_APP" -g "$RESOURCE_GROUP" --query properties.configuration.ingress.fqdn -o tsv)"
WEB_ENV_DOMAIN="${WEB_APP_FQDN#*.}"
WEB_CAND_HOST="${WEB_APP}---${CAND_LABEL}.${WEB_ENV_DOMAIN}"

# 3. Smoke the candidate pair through the labelled web URL, before any public traffic moves.
log "Smoke testing candidate pair at https://$WEB_CAND_HOST"
smoke_check "https://$WEB_CAND_HOST/"
smoke_check "https://$WEB_CAND_HOST/health/cosmos" "\"revision\":\"$API_CAND\""
smoke_check "https://$WEB_CAND_HOST/robots.txt" "sitemap"

# 4. Promote both apps together.
log "Promoting $API_CAND and $WEB_CAND to 100%"
az containerapp ingress traffic set -n "$API_APP" -g "$RESOURCE_GROUP" --revision-weight "$API_CAND=100" -o none
PROMOTED=1
az containerapp ingress traffic set -n "$WEB_APP" -g "$RESOURCE_GROUP" --revision-weight "$WEB_CAND=100" -o none

# 5. Public smoke. Failure here triggers restore_previous through the EXIT trap.
log "Public smoke checks on $PUBLIC_ORIGIN"
sleep 20
smoke_check "$PUBLIC_ORIGIN/"
smoke_check "$PUBLIC_ORIGIN/health/cosmos" "\"revision\":\"$API_CAND\""
smoke_check "$PUBLIC_ORIGIN/robots.txt" "sitemap"
smoke_check "$PUBLIC_ORIGIN/signup"
# 6. Old revisions must stop running workers after the verified pair is promoted.
# Cleanup failure must not roll back a healthy deployment; surface it for follow-up.
for pair in "$API_APP:$API_CAND" "$WEB_APP:$WEB_CAND"; do
  app="${pair%%:*}"; keep="${pair#*:}"
  if ! bash scripts/retire-nonserving-revisions.sh "$app" "$RESOURCE_GROUP" "$keep"; then
    log "WARNING: Could not retire every non-serving revision of $app. Check for stale workers."
  fi
done
log "Rollout complete. Previous revisions stopped and retained for rollback."
