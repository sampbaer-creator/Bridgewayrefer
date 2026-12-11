#!/usr/bin/env bash
# Sends the infrastructure watch's result to the private Log Analytics table BridgeWayWatch_CL through the Azure
# Monitor Logs Ingestion API. The Azure log alert in infra/monitoring.bicep emails the owner when a result is
# "failed" or "remediated", and when no result has arrived for 120 minutes (the watch stopped running).
#
# Usage: watch-report.sh <ok|skipped|remediated|failed> [detail file]
# Required env: WATCH_DCR_ENDPOINT (data collection rule logs ingestion endpoint), WATCH_DCR_ID (its immutable ID).
# Optional env: RUN_URL. Needs an Azure CLI login whose identity has Monitoring Metrics Publisher on the rule.
set -Eeuo pipefail
status="${1:-}"; detail_file="${2:-}"
[[ "$status" =~ ^(ok|skipped|remediated|failed)$ ]] || { echo "Usage: $0 <ok|skipped|remediated|failed> [detail file]" >&2; exit 2; }
: "${WATCH_DCR_ENDPOINT:?}" "${WATCH_DCR_ID:?}"
detail=""; [[ -z "$detail_file" || ! -f "$detail_file" ]] || detail="$(head -c 7000 "$detail_file")"
py="$(command -v python3 || command -v python)"
body="$(STATUS="$status" DETAIL="$detail" RUN_URL="${RUN_URL:-}" "$py" -c 'import json, os, datetime
print(json.dumps([{"TimeGenerated": datetime.datetime.now(datetime.timezone.utc).isoformat(), "Status": os.environ["STATUS"],
  "Detail": os.environ["DETAIL"], "RunUrl": os.environ["RUN_URL"]}]))')"
token="$(az account get-access-token --resource https://monitor.azure.com --query accessToken -o tsv)"
for attempt in 1 2 3 4; do
  code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 30 -X POST \
    "${WATCH_DCR_ENDPOINT%/}/dataCollectionRules/$WATCH_DCR_ID/streams/Custom-BridgeWayWatch?api-version=2023-01-01" \
    -H "Authorization: Bearer $token" -H 'Content-Type: application/json' --data-binary "$body" || echo 000)"
  [[ "$code" == 204 ]] && { echo "Reported '$status' to the alert log"; exit 0; }
  echo "Report attempt $attempt returned HTTP $code" >&2; sleep $((attempt * 10))
done
echo "::error::Could not report the watch result to Azure Monitor; the missing-report alert will fire if this continues"
exit 1
