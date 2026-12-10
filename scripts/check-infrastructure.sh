#!/usr/bin/env bash
# Read-only check for unexpected or unauthorized infrastructure in the subscription.
#
# Usage: check-infrastructure.sh check [inventory] [activity] [config]   (default: all three)
#        check-infrastructure.sh baseline     print the current production configuration fingerprint (JSON)
#        check-infrastructure.sh inventory    print the current resource inventory in approved-resources format
#
#   inventory  Every resource in the subscription must match a line of infra/approved-resources.txt
#              (<resource group glob> <resource type> <maximum count>). Anything new, or more of something than
#              approved, fails: new resources are how unexpected costs start. A temporary test resource group
#              (tag expiresAt) that is past its expiry also fails.
#   activity   Every administrative operation (create, change, delete, key listing) recorded in the Azure Activity
#              Log during the last ACTIVITY_WINDOW_MINUTES (default 60) must come from an approved identity:
#              APPROVED_CALLER_IDS, a space or comma separated list of object IDs (owner account, deployment
#              identity, watch identity). The list lives in a GitHub environment variable, never in this public
#              repository.
#   config     The cost- and security-relevant settings of the production resources (ingress, custom domains,
#              identities, registries, secret and environment variable NAMES, workload profiles, log routing,
#              registry/Cosmos/Key Vault/storage SKUs and network exposure) must equal
#              infra/production-baseline.json. Values of secrets and environment variables are never read.
#
# Required env: RESOURCE_GROUP (production). Optional: APPROVED_RESOURCES, BASELINE, APPROVED_CALLER_IDS,
#   ACTIVITY_WINDOW_MINUTES, WATCH_REPORT (file that receives full details, including caller IDs, for the private
#   alert log; the console and GitHub annotations never show caller IDs).
# Exit codes: 0 healthy, 1 problems found or Azure unreadable, 2 bad usage.
set -Eeuo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$here/lib/azure.sh"
export MSYS_NO_PATHCONV=1

command="${1:-check}"; shift || true
[[ "$command" =~ ^(check|baseline|inventory)$ ]] || { echo "Usage: $0 check [inventory] [activity] [config] | baseline | inventory" >&2; exit 2; }
parts=("$@"); [[ ${#parts[@]} -gt 0 ]] || parts=(inventory activity config)
for part in "${parts[@]}"; do [[ "$part" =~ ^(inventory|activity|config)$ ]] || { echo "Unknown check: $part" >&2; exit 2; }; done
: "${RESOURCE_GROUP:?}"
approved="${APPROVED_RESOURCES:-$here/../infra/approved-resources.txt}"
baseline="${BASELINE:-$here/../infra/production-baseline.json}"
window="${ACTIVITY_WINDOW_MINUTES:-60}"
py="$(command -v python3 || command -v python)" || { echo "python is required" >&2; exit 1; }

work="$(mktemp -d)"; trap 'rm -rf -- "$work"' EXIT
native() { if command -v cygpath > /dev/null 2>&1; then cygpath -m "$1"; else printf '%s\n' "$1"; fi; }  # Windows Python needs C:/ paths
want() { [[ " ${parts[*]} " == *" $1 "* || "$command" != check ]]; }

if want inventory || want config; then
  az_retry group list --query "[].{name:name, expiresAt:tags.expiresAt}" -o json > "$work/groups.json"
  az_retry resource list --query "[].{group:resourceGroup, type:type, name:name, id:id}" -o json > "$work/resources.json"
fi
if [[ "$command" == baseline ]] || { [[ "$command" == check ]] && want config; }; then
  ids="$("$py" -c 'import json,sys
rg=sys.argv[2].lower()
keep=("microsoft.app/containerapps","microsoft.app/managedenvironments","microsoft.app/managedenvironments/managedcertificates",
      "microsoft.containerregistry/registries","microsoft.documentdb/databaseaccounts","microsoft.keyvault/vaults","microsoft.storage/storageaccounts")
for r in json.load(open(sys.argv[1])):
    if r["group"].lower()==rg and r["type"].lower() in keep: print(r["id"])' "$(native "$work/resources.json")" "$RESOURCE_GROUP" | tr -d '\r')"
  [[ -n "$ids" ]] || { annotate error "No production resources found in $RESOURCE_GROUP"; exit 1; }
  # One call for all resources; Reader access is enough and no secret value is returned by a resource GET.
  # shellcheck disable=SC2086
  az_retry resource show --ids $ids -o json > "$work/config.json"
fi
if [[ "$command" == check ]] && want activity; then
  az_retry monitor activity-log list --offset "${window}m" --max-events 5000 \
    --query "[?category.value=='Administrative'].{caller:caller, oid:claims.\"http://schemas.microsoft.com/identity/claims/objectidentifier\", op:operationName.value, status:status.value, resource:resourceId, correlation:correlationId, time:eventTimestamp}" \
    -o json > "$work/activity.json"
fi

status=0
"$py" - "$command" "$(native "$work")" "$(native "$approved")" "$(native "$baseline")" "${APPROVED_CALLER_IDS:-}" "${parts[@]}" > "$work/out" <<'PY' || status=$?
import fnmatch, json, os, re, sys
from datetime import datetime, timezone

command, work, approved_file, baseline_file, callers = sys.argv[1:6]
parts = set(sys.argv[6:])
def load(name):
    path = os.path.join(work, name)
    if not os.path.exists(path): return None
    data = json.load(open(path, encoding="utf-8"))
    return data if isinstance(data, list) else [data]
def out(level, message): print(f"{level}\t{message}")

def last(value): return (value or "").rstrip("/").split("/")[-1]
def names(items, key="name"): return sorted(str(i.get(key)) for i in (items or []) if i.get(key) is not None)
def repo(image):
    image = image or ""
    if "@" in image: return image.split("@")[0]
    head, _, tail = image.rpartition(":")
    return head if head and "/" not in tail else image

def fingerprint(resources):
    result, seen = {}, {}
    for r in resources:
        t, p = r.get("type", "").lower(), r.get("properties") or {}
        if t == "microsoft.app/containerapps":
            c, ing = p.get("configuration") or {}, (p.get("configuration") or {}).get("ingress") or {}
            tpl = p.get("template") or {}
            ident = r.get("identity") or {}
            fp = {
                "revisionMode": c.get("activeRevisionsMode"),
                "environment": last(p.get("managedEnvironmentId") or p.get("environmentId")),
                "workloadProfile": p.get("workloadProfileName"),
                "ingress": None if not ing else {
                    "external": ing.get("external"), "targetPort": ing.get("targetPort"), "exposedPort": ing.get("exposedPort") or 0,
                    "transport": ing.get("transport"), "allowInsecure": ing.get("allowInsecure"),
                    "clientCertificateMode": ing.get("clientCertificateMode"), "cors": bool(ing.get("corsPolicy")),
                    "ipRestrictions": len(ing.get("ipSecurityRestrictions") or []),
                    "additionalPorts": len(ing.get("additionalPortMappings") or []),
                    "customDomains": sorted(f"{d.get('name')}:{d.get('bindingType')}" for d in ing.get("customDomains") or []),
                },
                "identity": {"type": ident.get("type"), "userAssigned": len(ident.get("userAssignedIdentities") or {})},
                "registries": sorted(f"{g.get('server')}:{'password' if g.get('passwordSecretRef') else (g.get('identity') or '').lower() if (g.get('identity') or '').lower() == 'system' else 'user-identity'}" for g in c.get("registries") or []),
                "secrets": names(c.get("secrets")),
                "dapr": bool((c.get("dapr") or {}).get("enabled")),
                "containers": [{"name": k.get("name"), "image": repo(k.get("image")), "env": names(k.get("env")),
                                "probes": sorted(str(x.get("type")) for x in k.get("probes") or []),
                                "volumeMounts": len(k.get("volumeMounts") or [])} for k in tpl.get("containers") or []],
                "initContainers": len(tpl.get("initContainers") or []),
                "volumes": len(tpl.get("volumes") or []),
                "serviceBinds": len(tpl.get("serviceBinds") or []),
            }
            key = f"containerApp:{r.get('name')}"
        elif t == "microsoft.app/managedenvironments":
            fp = {"logs": (p.get("appLogsConfiguration") or {}).get("destination"),
                  "workloadProfiles": sorted(f"{w.get('name')}:{w.get('workloadProfileType')}" for w in p.get("workloadProfiles") or []),
                  "zoneRedundant": p.get("zoneRedundant"), "vnet": bool((p.get("vnetConfiguration") or {}).get("infrastructureSubnetId")),
                  "publicNetworkAccess": p.get("publicNetworkAccess"),
                  "mtls": bool(((p.get("peerAuthentication") or {}).get("mtls") or {}).get("enabled")),
                  "customDomainSuffix": (p.get("customDomainConfiguration") or {}).get("dnsSuffix")}
            key = "managedEnvironment"
        elif t == "microsoft.app/managedenvironments/managedcertificates":
            fp = {"validation": p.get("domainControlValidation")}
            key = f"managedCertificate:{p.get('subjectName')}"
        elif t == "microsoft.containerregistry/registries":
            fp = {"sku": (r.get("sku") or {}).get("name"), "adminUser": p.get("adminUserEnabled"),
                  "publicNetworkAccess": p.get("publicNetworkAccess"), "anonymousPull": p.get("anonymousPullEnabled")}
            key = "containerRegistry"
        elif t == "microsoft.documentdb/databaseaccounts":
            fp = {"kind": r.get("kind"), "capabilities": names(p.get("capabilities")), "publicNetworkAccess": p.get("publicNetworkAccess"),
                  "localAuthDisabled": p.get("disableLocalAuth"), "freeTier": p.get("enableFreeTier"),
                  "backup": (p.get("backupPolicy") or {}).get("type"), "regions": names(p.get("locations"), "locationName"),
                  "ipRules": len(p.get("ipRules") or [])}
            key = "cosmosAccount"
        elif t == "microsoft.keyvault/vaults":
            fp = {"sku": (p.get("sku") or {}).get("name"), "rbac": p.get("enableRbacAuthorization"),
                  "publicNetworkAccess": p.get("publicNetworkAccess"), "purgeProtection": p.get("enablePurgeProtection"),
                  "networkDefault": (p.get("networkAcls") or {}).get("defaultAction")}
            key = "keyVault"
        elif t == "microsoft.storage/storageaccounts":
            fp = {"sku": (r.get("sku") or {}).get("name"), "kind": r.get("kind"), "blobPublicAccess": p.get("allowBlobPublicAccess"),
                  "minimumTls": p.get("minimumTlsVersion"), "publicNetworkAccess": p.get("publicNetworkAccess"),
                  "sharedKey": p.get("allowSharedKeyAccess"), "httpsOnly": p.get("supportsHttpsTrafficOnly")}
            key = "storageAccount"
        else:
            continue
        seen[key] = seen.get(key, 0) + 1
        result[key if seen[key] == 1 else f"{key}#{seen[key]}"] = fp
    return dict(sorted(result.items()))

def approved_lines():
    rules = []
    for n, line in enumerate(open(approved_file, encoding="utf-8"), 1):
        line = line.split("#", 1)[0].strip()
        if not line: continue
        fields = line.split()
        if len(fields) != 3 or not fields[2].isdigit(): raise SystemExit(f"approved-resources line {n} is malformed: {line}")
        rules.append([fields[0].lower(), fields[1].lower(), int(fields[2]), {}])
    return rules

if command == "baseline":
    print(json.dumps(fingerprint(load("config.json") or []), indent=2, sort_keys=True)); sys.exit(0)

if command == "inventory":
    counts = {}
    for r in load("resources.json") or []:
        k = (r["group"], r["type"]); counts[k] = counts.get(k, 0) + 1
    for (g, t), n in sorted(counts.items(), key=lambda x: (x[0][0].lower(), x[0][1].lower())): print(f"{g}\t{t}\t{n}")
    sys.exit(0)

problems = 0
if "inventory" in parts:
    rules = approved_lines()
    for r in load("resources.json") or []:
        g, t = r["group"].lower(), r["type"].lower()
        rule = next((x for x in rules if fnmatch.fnmatchcase(g, x[0]) and (x[1] == "*" or x[1] == t)), None)
        if rule is None:
            out("error", f"Unapproved resource: {r['type']} '{r['name']}' in resource group {r['group']}"); problems += 1
        else:
            rule[3][r["group"]] = rule[3].get(r["group"], 0) + 1
    # Limits apply per resource group, so each temporary test group gets its own allowance.
    for pattern, t, limit, counts in rules:
        for group, count in sorted(counts.items()):
            if count > limit: out("error", f"{count} resources of type {t} in {group}, more than the {limit} approved"); problems += 1
    now = datetime.now(timezone.utc)
    for grp in load("groups.json") or []:
        exp = grp.get("expiresAt")
        if exp:
            try: when = datetime.fromisoformat(exp.replace("Z", "+00:00"))
            except ValueError: when = None
            if when is None or when < now:
                out("error", f"Temporary resource group {grp['name']} is past its expiry ({exp}); delete it if its test finished"); problems += 1
    print(f"info\tInventory: {len(load('resources.json') or [])} resources checked against {len(rules)} approved entries")

if "activity" in parts:
    allowed = {c.strip().lower() for c in re.split(r"[\s,]+", callers) if c.strip()}
    if not allowed:
        out("error", "APPROVED_CALLER_IDS is not configured, so changes by unknown identities cannot be detected"); problems += 1
    else:
        reported, events = set(), load("activity.json") or []
        for e in events:
            if (e.get("status") or "") not in ("Succeeded", "Accepted", "Started"): continue
            who = {(e.get("oid") or "").lower(), (e.get("caller") or "").lower()}
            if who & allowed: continue
            key = (e.get("correlation"), e.get("op"))
            if key in reported: continue
            reported.add(key)
            rid = e.get("resource") or ""
            target = "/".join(rid.split("/")[-2:]) if rid else "subscription"
            out("error", f"Change by an unapproved identity: {e.get('op')} on {target}"); problems += 1
            out("private", f"unapproved caller {e.get('caller')} (object id {e.get('oid')}) ran {e.get('op')} on {rid} at {e.get('time')}")
        print(f"info\tActivity: {len(events)} administrative events checked")

if "config" in parts:
    current = fingerprint(load("config.json") or [])
    try: expected = json.load(open(baseline_file, encoding="utf-8"))
    except FileNotFoundError: expected = None
    if expected is None:
        out("error", f"Baseline {baseline_file} not found; create it with: check-infrastructure.sh baseline"); problems += 1
    else:
        def walk(path, a, b):
            global problems
            if isinstance(a, dict) and isinstance(b, dict):
                for k in sorted(set(a) | set(b)): walk(f"{path}.{k}" if path else k, a.get(k, "<missing>"), b.get(k, "<missing>"))
            elif a != b:
                out("error", f"Configuration changed: {path} is {json.dumps(b)}, approved baseline is {json.dumps(a)}"); problems += 1
        walk("", expected, current)
        print(f"info\tConfiguration: {len(current)} production resources compared with the approved baseline")
sys.exit(1 if problems else 0)
PY

[[ "$command" == check ]] || { tr -d '\r' < "$work/out"; exit "$status"; }
while IFS=$'\t' read -r level message; do
  message="${message%$'\r'}"
  case "$level" in
    error|warning) annotate "$level" "$message" ;;
    private) [[ -z "${WATCH_REPORT:-}" ]] || echo "detail: $message" >> "$WATCH_REPORT" ;;
    info) echo "$message" ;;
    *) echo "$level $message" ;;
  esac
done < "$work/out"
(( status == 0 )) && echo "Infrastructure check (${parts[*]}) passed" || echo "Infrastructure check (${parts[*]}) found problems" >&2
exit "$status"
