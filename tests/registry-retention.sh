#!/usr/bin/env bash
# Tests scripts/registry-retention.sh with a mocked `az` (nothing touches Azure).
set -Eeuo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
work="$(mktemp -d "${TMPDIR:-/tmp}/bridgeway-retention.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin"
d() { printf 'sha256:%064d' "$1"; } # fake digest
sha() { printf '%040d' "$1"; }     # fake commit tag

# Revisions: created, name, active, image. The API serves revision 12 by digest; old ones used commit tags.
{
  for i in $(seq 1 12); do
    created="2026-11-$(printf '%02d' "$i")T00:00:00+00:00"
    if (( i == 12 )); then printf '%s\tapi--r%s\tTrue\treg.test/bridgeway-api@%s\n' "$created" "$i" "$(d 12)"
    else printf '%s\tapi--r%s\tFalse\treg.test/bridgeway-api:%s\n' "$created" "$i" "$(sha "$i")"; fi
  done
} > "$work/api-revisions"
printf '2026-11-01T00:00:00+00:00\tweb--r1\tTrue\treg.test/bridgeway-web@%s\n' "$(d 1)" > "$work/web-revisions"
# Manifests: 20 per repo, created on day i, tagged with the commit sha; manifest 15 also has a named tag.
for repo in api web; do
  for i in $(seq 1 20); do
    tags="$(sha "$i")"; (( i == 15 )) && tags="$tags,release-candidate"
    printf '2026-10-%02dT00:00:00Z\t%s\t1073741824\t%s\n' "$i" "$(d "$i")" "$tags"
  done > "$work/$repo-manifests"
done

cat > "$work/bin/az" <<MOCK
#!/usr/bin/env bash
echo "az \$*" >> "$work/calls"
case "\$*" in
  *"revision list -n api"*) cat "$work/api-revisions" ;;
  *"revision list -n web"*) cat "$work/web-revisions" ;;
  *"manifest list-metadata"*"--name bridgeway-api"*) cat "$work/api-manifests" ;;
  *"manifest list-metadata"*"--name bridgeway-web"*) cat "$work/web-manifests" ;;
  *"manifest delete"*) ;;
  *"show-usage"*) echo 5368709120 ;;
  *) echo "unexpected: \$*" >&2; exit 1 ;;
esac
MOCK
chmod +x "$work/bin/az"
failures=0
run() { local status=0; : > "$work/calls"
  env PATH="$work/bin:$PATH" ACR_NAME=acr ACR_LOGIN_SERVER=reg.test RESOURCE_GROUP=rg API_APP=api WEB_APP=web \
    KEEP_RECENT_REVISIONS=3 KEEP_RECENT_MANIFESTS=2 MIN_AGE_DAYS=7 RETENTION_PLAN="$work/plan" "$@" \
    bash scripts/registry-retention.sh ${ARGS:-} > "$work/log" 2>&1 || status=$?; echo "$status"; }
check() { if eval "$2"; then echo "ok   - $1"; else echo "FAIL - $1"; sed 's/^/       /' "$work/log"; failures=$((failures + 1)); fi; }
planned() { grep -q "$1	$2	" "$work/plan"; }

status=$(run)
check "dry run succeeds" '[[ $status -eq 0 ]]'
check "dry run deletes nothing" '! grep -q "manifest delete" "$work/calls"'
check "serving API image (by digest) is protected" '! planned bridgeway-api "$(d 12)"'
check "rollback window images (resolved from commit tags) are protected" '! planned bridgeway-api "$(d 11)" && ! planned bridgeway-api "$(d 10)"'
check "images outside the rollback window are planned for deletion" 'planned bridgeway-api "$(d 9)" && planned bridgeway-api "$(d 1)"'
check "newest manifests are protected" '! planned bridgeway-api "$(d 20)" && ! planned bridgeway-api "$(d 19)"'
check "named tags are protected" '! planned bridgeway-api "$(d 15)" && ! planned bridgeway-web "$(d 15)"'
check "serving web image is protected" '! planned bridgeway-web "$(d 1)"'
check "plan totals are reported" 'grep -q "Dry run:" "$work/log"'

status=$(ARGS=--apply run)
check "--apply without confirmation is refused" '[[ $status -eq 2 ]] && ! grep -q "manifest delete" "$work/calls"'

status=$(ARGS=--apply run CONFIRM_REGISTRY_DELETE=yes)
check "--apply with confirmation deletes exactly the plan" '[[ $status -eq 0 && $(grep -c "manifest delete" "$work/calls") -eq $(wc -l < "$work/plan") ]]'
check "never deletes a protected digest" '! grep -q "bridgeway-api@$(d 12)" "$work/calls" && ! grep -q "bridgeway-web@$(d 1) " "$work/calls"'

: > "$work/api-revisions"
status=$(run)
check "refuses to continue when revisions cannot be read" '[[ $status -ne 0 ]] && ! grep -q "manifest delete" "$work/calls"'

status=$(run KEEP_RECENT_REVISIONS=1)
check "refuses a rollback window below 2" '[[ $status -eq 2 ]]'

(( failures == 0 )) || { echo "$failures registry retention test(s) failed" >&2; exit 1; }
echo "Registry retention tests passed"
