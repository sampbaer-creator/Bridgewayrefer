#!/usr/bin/env bash
# Tests scripts/check-infrastructure.sh against a fake `az` that serves JSON fixtures (nothing touches Azure).
set -Eeuo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"
work="$(mktemp -d "${TMPDIR:-/tmp}/bridgeway-infra.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin" "$work/fx"
cat > "$work/bin/az" <<'FAKE'
#!/usr/bin/env bash
case "$*" in
  "group list"*) cat "$FX/groups.json" ;;
  "resource list"*) cat "$FX/resources.json" ;;
  "resource show"*) cat "$FX/config.json" ;;
  "monitor activity-log list"*) cat "$FX/activity.json" ;;
  *) echo "fake az: unexpected $*" >&2; exit 1 ;;
esac
FAKE
chmod +x "$work/bin/az"
failures=0
py="$(command -v python3 || command -v python)"
native() { if command -v cygpath > /dev/null 2>&1; then cygpath -m "$1"; else printf '%s\n' "$1"; fi; }

# Fixtures: a small production group with two apps, one registry, plus an approved test group.
write_fixtures() { # write_fixtures <python statements that modify groups/resources/config/activity>
  "$py" - "$(native "$work/fx")" "$1" <<'PY'
import json, os, sys
from datetime import datetime, timedelta, timezone
fx, change = sys.argv[1], sys.argv[2]
sub = "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups"
def app(name, external, env):
    return {"id": f"{sub}/Prod/providers/Microsoft.App/containerApps/{name}", "name": name, "type": "Microsoft.App/containerApps",
            "identity": {"type": "SystemAssigned"},
            "properties": {"managedEnvironmentId": f"{sub}/Prod/providers/Microsoft.App/managedEnvironments/env", "workloadProfileName": "Consumption",
                "configuration": {"activeRevisionsMode": "Multiple", "registries": [{"server": "acr.azurecr.io", "identity": "system"}],
                    "secrets": [{"name": "stripe-secret-key"}],
                    "ingress": {"external": external, "targetPort": 3000, "transport": "Auto", "allowInsecure": False,
                                "customDomains": [{"name": "example.com", "bindingType": "SniEnabled"}] if external else None}},
                "template": {"containers": [{"name": name, "image": f"acr.azurecr.io/{name}@sha256:abc", "env": env}]}}}
groups = [{"name": "Prod", "expiresAt": None}, {"name": "bw-costtest-1", "expiresAt": (datetime.now(timezone.utc) + timedelta(hours=1)).strftime("%Y-%m-%dT%H:%MZ")}]
config = [app("web", True, [{"name": "API_ORIGIN", "value": "https://one"}]), app("api", False, [{"name": "Cosmos__Endpoint", "value": "x"}]),
          {"id": f"{sub}/Prod/providers/Microsoft.ContainerRegistry/registries/acr", "name": "acr", "type": "Microsoft.ContainerRegistry/registries",
           "sku": {"name": "Basic"}, "properties": {"adminUserEnabled": False, "publicNetworkAccess": "Enabled", "anonymousPullEnabled": False}}]
resources = [{"group": "Prod", "type": r["type"], "name": r["name"], "id": r["id"]} for r in config]
resources.append({"group": "bw-costtest-1", "type": "Microsoft.App/managedEnvironments", "name": "e", "id": f"{sub}/bw-costtest-1/providers/Microsoft.App/managedEnvironments/e"})
activity = [{"caller": "owner@example.com", "oid": "owner-oid", "op": "Microsoft.App/containerApps/write", "status": "Succeeded",
             "resource": f"{sub}/Prod/providers/Microsoft.App/containerApps/web", "correlation": "c1", "time": "now"}]
exec(change)
for name, value in (("groups", groups), ("resources", resources), ("config", config), ("activity", activity)):
    json.dump(value, open(os.path.join(fx, name + ".json"), "w"))
PY
}
cat > "$work/approved.txt" <<'EOF'
# test approvals
Prod  Microsoft.App/containerApps  2
Prod  Microsoft.ContainerRegistry/registries  1
bw-costtest-*  Microsoft.App/managedEnvironments  1
EOF

run() { # run <expected exit> <label> <args...>
  local expected="$1" label="$2" status=0; shift 2
  : > "$work/report"
  env PATH="$work/bin:$PATH" FX="$work/fx" RESOURCE_GROUP=Prod APPROVED_RESOURCES="$work/approved.txt" BASELINE="$work/baseline.json" \
    APPROVED_CALLER_IDS="${CALLERS-owner-oid deployer-oid}" WATCH_REPORT="$work/report" AZ_RETRY_DELAY_SECONDS=0 \
    bash scripts/check-infrastructure.sh "$@" > "$work/out" 2>&1 || status=$?
  if [[ "$status" -eq "$expected" ]]; then echo "ok   - $label"; else
    echo "FAIL - $label: expected exit $expected, got $status"; sed 's/^/       /' "$work/out"; failures=$((failures + 1)); fi
}
says() { if grep -q -- "$2" "$work/out"; then echo "ok   -   $1"; else echo "FAIL -   $1 (missing: $2)"; sed 's/^/       /' "$work/out"; failures=$((failures + 1)); fi; }
hides() { if ! grep -q -- "$2" "$work/out"; then echo "ok   -   $1"; else echo "FAIL -   $1 (printed: $2)"; failures=$((failures + 1)); fi; }
reports() { if grep -q -- "$2" "$work/report"; then echo "ok   -   $1"; else echo "FAIL -   $1 (report lacks: $2)"; failures=$((failures + 1)); fi; }

write_fixtures ""
run 0 "baseline mode prints the configuration fingerprint" baseline
cp "$work/out" "$work/baseline.json"
says "fingerprint keeps setting names" '"API_ORIGIN"'
hides "fingerprint never contains setting values" 'https://one'
hides "fingerprint never contains the image digest" 'sha256'
run 0 "approved resources, approved callers and the baseline configuration pass" check

write_fixtures 'resources.append({"group": "Prod", "type": "Microsoft.Compute/virtualMachines", "name": "vm1", "id": "x"})'
run 1 "an unapproved resource type fails" check inventory
says "names the resource" "Unapproved resource: Microsoft.Compute/virtualMachines 'vm1'"

write_fixtures 'resources.append({"group": "Prod", "type": "Microsoft.App/containerApps", "name": "extra", "id": "x"})'
run 1 "more container apps than approved fails" check inventory
says "reports the count" "3 resources of type microsoft.app/containerapps in Prod"

write_fixtures 'groups.append({"name": "bw-costtest-2", "expiresAt": groups[1]["expiresAt"]}); resources.append({"group": "bw-costtest-2", "type": "Microsoft.App/managedEnvironments", "name": "e", "id": "y"})'
run 0 "limits apply per resource group (two test groups, one environment each)" check inventory

write_fixtures 'groups[1]["expiresAt"] = "2020-01-01T00:00Z"'
run 1 "a temporary test group past its expiry fails" check inventory
says "names the group" "bw-costtest-1 is past its expiry"

write_fixtures 'activity.append({"caller": "intruder@example.com", "oid": "bad-oid", "op": "Microsoft.Compute/virtualMachines/write", "status": "Succeeded", "resource": "/subscriptions/s/resourceGroups/Prod/providers/Microsoft.Compute/virtualMachines/vm1", "correlation": "c2", "time": "t"})'
run 1 "a change by an unapproved identity fails" check activity
says "names the operation" "unapproved identity: Microsoft.Compute/virtualMachines/write"
hides "the public log never shows the caller" "intruder@example.com"
hides "the public log never shows the object id" "bad-oid"
reports "the private report has the caller for the owner" "intruder@example.com"

write_fixtures 'activity.append({"caller": "intruder@example.com", "oid": "bad-oid", "op": "x/write", "status": "Failed", "resource": "r", "correlation": "c3", "time": "t"})'
run 0 "failed attempts by unknown identities are not reported as changes" check activity

write_fixtures ""
CALLERS="" run 1 "a missing approved-caller list fails closed" check activity

write_fixtures 'config[0]["properties"]["configuration"]["ingress"]["external"] = False'
run 1 "ingress exposure drift fails" check config
says "explains the drift" "containerApp:web.ingress.external is false"

write_fixtures 'config[1]["properties"]["template"]["containers"][0]["env"].append({"name": "NEW_SETTING", "value": "v"})'
run 1 "a new environment variable name is configuration drift" check config

write_fixtures 'config[0]["properties"]["template"]["containers"][0]["env"][0]["value"] = "https://two"; config[0]["properties"]["template"]["containers"][0]["image"] = "acr.azurecr.io/web@sha256:def"'
run 0 "new setting values and image digests (every deployment) are not drift" check config

write_fixtures 'config[2]["sku"]["name"] = "Premium"'
run 1 "a registry SKU change (cost) fails" check config

rm "$work/baseline.json"; write_fixtures ""
run 1 "a missing baseline fails" check config

run 2 "unknown checks are refused" check everything

if [[ "$failures" -gt 0 ]]; then echo "$failures infrastructure check test(s) failed"; exit 1; fi
echo "Infrastructure check tests passed"
