#!/usr/bin/env bash
# Registry retention for bridgeway-api and bridgeway-web images in Azure Container Registry.
#
# Usage: registry-retention.sh            dry run (default): lists what would be deleted, changes nothing
#        registry-retention.sh --apply    deletes the listed manifests; also requires CONFIRM_REGISTRY_DELETE=yes
#
# Required env: ACR_NAME, ACR_LOGIN_SERVER, RESOURCE_GROUP, API_APP, WEB_APP
# Optional env: KEEP_RECENT_REVISIONS (default 10)  newest revisions per app whose images are kept for rollback
#               KEEP_RECENT_MANIFESTS (default 10)  newest manifests per repository kept regardless of use
#               MIN_AGE_DAYS (default 7)            manifests newer than this are never deleted (builds in flight)
#               RETENTION_PLAN (file)               receives the deletion plan as TSV: repo, digest, created, bytes, tags
#
# A manifest is protected (never deleted) when any of these hold:
#   - an active revision of either app runs it (production);
#   - one of the KEEP_RECENT_REVISIONS newest revisions of either app runs it, active or not (rollback window);
#   - it is one of the KEEP_RECENT_MANIFESTS newest manifests in its repository;
#   - it is younger than MIN_AGE_DAYS;
#   - it carries a tag that is not a 40-character commit SHA (named tags are kept conservatively).
# Revisions reference images by digest (repo@sha256:...) or by commit tag (repo:<sha>); tags are resolved to
# digests before deciding. If anything cannot be read or resolved, the script stops without deleting.
set -Eeuo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/lib/azure.sh"

apply=0
case "${1:-}" in
  "") ;;
  --apply) apply=1 ;;
  *) echo "Usage: $0 [--apply]" >&2; exit 2 ;;
esac
: "${ACR_NAME:?}" "${ACR_LOGIN_SERVER:?}" "${RESOURCE_GROUP:?}" "${API_APP:?}" "${WEB_APP:?}"
keep_revisions="${KEEP_RECENT_REVISIONS:-10}"
keep_manifests="${KEEP_RECENT_MANIFESTS:-10}"
min_age_days="${MIN_AGE_DAYS:-7}"
for n in "$keep_revisions" "$keep_manifests" "$min_age_days"; do [[ "$n" =~ ^[0-9]+$ ]] || { echo "Retention counts must be whole numbers" >&2; exit 2; }; done
(( keep_revisions >= 2 && keep_manifests >= 2 )) || { echo "Keep at least 2 revisions and 2 manifests for rollback" >&2; exit 2; }
if (( apply )) && [[ "${CONFIRM_REGISTRY_DELETE:-}" != "yes" ]]; then
  echo "Refusing to delete: set CONFIRM_REGISTRY_DELETE=yes together with --apply" >&2; exit 2
fi

work="$(mktemp -d)"; trap 'rm -rf -- "$work"' EXIT
cutoff="$(date -u -d "-${min_age_days} days" +%Y-%m-%dT%H:%M:%S 2>/dev/null || python3 -c "import datetime,sys;print((datetime.datetime.utcnow()-datetime.timedelta(days=int(sys.argv[1]))).strftime('%Y-%m-%dT%H:%M:%S'))" "$min_age_days")"

# 1. Images used by revisions: every active revision plus the newest N of each app.
: > "$work/used"
for app in "$API_APP" "$WEB_APP"; do
  az_retry containerapp revision list -n "$app" -g "$RESOURCE_GROUP" --all \
    --query "[].[properties.createdTime, name, properties.active, properties.template.containers[0].image]" -o tsv > "$work/revisions"
  [[ -s "$work/revisions" ]] || { echo "No revisions found for $app; refusing to continue" >&2; exit 1; }
  sort -r "$work/revisions" | awk -F'\t' -v n="$keep_revisions" '
    { reason = "" }
    NR <= n { reason = "rollback window" }
    $3 == "True" { reason = "active revision" }
    reason != "" { print $4 "\t" reason " (" $2 ")" }' >> "$work/used"
done

total_delete=0; total_bytes=0
[[ -z "${RETENTION_PLAN:-}" ]] || : > "$RETENTION_PLAN"
for repo in bridgeway-api bridgeway-web; do
  az_retry acr manifest list-metadata --registry "$ACR_NAME" --name "$repo" \
    --query "[].[createdTime, digest, imageSize || \`0\`, join(',', tags || \`[]\`)]" -o tsv > "$work/manifests"
  [[ -s "$work/manifests" ]] || { echo "No manifests listed for $repo; refusing to continue" >&2; exit 1; }

  # Resolve every image reference of this repository to a digest.
  : > "$work/protected"
  while IFS=$'\t' read -r image reason; do
    [[ "$image" == "$ACR_LOGIN_SERVER/$repo"[@:]* ]] || continue
    ref="${image#"$ACR_LOGIN_SERVER/$repo"}"
    if [[ "$ref" == @sha256:* ]]; then digest="${ref#@}"
    else
      tag="${ref#:}"
      digest="$(awk -F'\t' -v t="$tag" '{ n = split($4, tags, ","); for (i = 1; i <= n; i++) if (tags[i] == t) print $2 }' "$work/manifests" | head -1)"
      [[ -n "$digest" ]] || { echo "  note: $repo:$tag ($reason) no longer exists in the registry; that revision cannot be reactivated"; continue; }
    fi
    printf '%s\t%s\n' "$digest" "$reason" >> "$work/protected"
  done < "$work/used"

  sort -r "$work/manifests" | awk -F'\t' -v OFS='\t' -v keep="$keep_manifests" -v cutoff="$cutoff" -v repo="$repo" '
    FNR == NR { protect[$1] = $2; next }
    {
      reason = ""
      if ($2 in protect) reason = protect[$2]
      else if (++rank <= keep) reason = "newest " keep " manifests"
      else if (substr($1, 1, 19) >= cutoff) reason = "younger than retention age"
      else {
        n = split($4, tags, ",")
        for (i = 1; i <= n; i++) if (tags[i] !~ /^[0-9a-f]{40}$/) reason = "named tag " tags[i]
      }
      if (reason == "") print repo, $2, $1, $3, $4 > "/dev/stdout"
      else print repo, $2, reason > "/dev/stderr"
    }' "$work/protected" - > "$work/delete" 2> "$work/kept"

  count=$(wc -l < "$work/delete" | tr -d ' ')
  bytes=$(awk -F'\t' '{ s += $4 } END { printf "%d", s }' "$work/delete")
  kept=$(wc -l < "$work/kept" | tr -d ' ')
  echo "$repo: $(wc -l < "$work/manifests" | tr -d ' ') manifests; keep $kept; delete $count (~$(awk -v b="$bytes" 'BEGIN{printf "%.2f", b/1073741824}') GiB before layer sharing)"
  awk -F'\t' '{ r = $3; sub(/ \(.*/, "", r); print r }' "$work/kept" | sort | uniq -c | sort -rn | sed 's/^ */    kept for: /'
  [[ -z "${RETENTION_PLAN:-}" ]] || cat "$work/delete" >> "$RETENTION_PLAN"
  total_delete=$((total_delete + count)); total_bytes=$((total_bytes + bytes))

  if (( apply )); then
    while IFS=$'\t' read -r r digest _; do
      [[ -n "$digest" ]] || continue
      az_retry acr manifest delete --registry "$ACR_NAME" --name "$r@$digest" --yes -o none
      echo "  deleted $r@$digest"
    done < "$work/delete"
  fi
done

if (( apply )); then
  echo "Deleted $total_delete manifests."
  az_retry acr show-usage -n "$ACR_NAME" --query "value[?name=='Size'].currentValue" -o tsv | awk '{ printf "Registry size now %.2f GiB (Basic includes 10 GiB)\n", $1/1073741824 }'
else
  echo "Dry run: $total_delete manifests (~$(awk -v b="$total_bytes" 'BEGIN{printf "%.2f", b/1073741824}') GiB before layer sharing) would be deleted. Nothing was changed."
fi
