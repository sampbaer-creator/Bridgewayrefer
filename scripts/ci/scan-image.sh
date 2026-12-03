#!/usr/bin/env bash
# Scans a container image for fixable HIGH/CRITICAL vulnerabilities with Trivy.
#
#   scripts/ci/scan-image.sh <image-ref> [--mode enforce|report] [--remote]
#
#   enforce  Exit 1 when a fixable HIGH or CRITICAL vulnerability is found, or when the scan itself cannot complete.
#   report   Print findings but always exit 0 (advisory). Used only where a known finding is tracked for a fix.
#   --remote Pull straight from the registry instead of the local Docker daemon (needed for images that only exist in ACR).
#
# Only vulnerabilities that already have a vendor fix are counted (--ignore-unfixed), so a failure always has a remedy.
# Temporary exceptions go in .trivyignore with an expiry (CVE-xxxx exp:YYYY-MM-DD) and a reviewed pull request.
# Registry credentials for --remote come from TRIVY_USERNAME / TRIVY_PASSWORD or the Docker credential store.
set -Eeuo pipefail

image="${1:?usage: scan-image.sh <image-ref> [--mode enforce|report] [--remote]}"; shift
mode="enforce"; remote=0
while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode) mode="${2:?}"; shift 2 ;;
    --remote) remote=1; shift ;;
    *) echo "scan-image: unknown argument $1" >&2; exit 2 ;;
  esac
done
[[ "$mode" == "enforce" || "$mode" == "report" ]] || { echo "scan-image: --mode must be enforce or report" >&2; exit 2; }
command -v trivy >/dev/null || { echo "scan-image: trivy is not installed (scripts/ci/install-security-tools.sh)" >&2; exit 2; }

root="$(cd "$(dirname "$0")/../.." && pwd)"
args=(image --scanners vuln --severity "HIGH,CRITICAL" --ignore-unfixed --no-progress --format table
      --db-repository "ghcr.io/aquasecurity/trivy-db:2,public.ecr.aws/aquasecurity/trivy-db:2")
[[ -f "$root/.trivyignore" ]] && args+=(--ignorefile "$root/.trivyignore")
[[ "$remote" -eq 1 ]] && args+=(--image-src remote)

run_scan() { trivy "${args[@]}" --exit-code 1 "$image"; }

status=0
run_scan || status=$?
if [[ "$status" -ne 0 && "$mode" == "enforce" ]]; then
  # Trivy returns 1 both for findings and for operational errors (for example a registry rate limit while fetching
  # its database). Retry once so a transient error is not mistaken for a verdict; findings reproduce deterministically.
  echo "scan-image: first attempt exited $status; retrying once" >&2
  sleep 5
  status=0; run_scan || status=$?
fi

if [[ "$status" -eq 0 ]]; then
  # A clean result is only meaningful against a recent vulnerability database (default maximum age: 72 hours).
  if ! trivy --version --format json 2>/dev/null | node "$root/scripts/ci/trivy-db-fresh.mjs" "${SCAN_DB_MAX_AGE_HOURS:-72}"; then
    if [[ "$mode" == "enforce" ]]; then echo "scan-image: FAIL $image (stale or unreadable vulnerability database)" >&2; exit 1; fi
    echo "scan-image: warning: stale or unreadable vulnerability database (report-only)" >&2
  fi
  echo "scan-image: PASS $image ($mode)"; exit 0
fi
if [[ "$mode" == "report" ]]; then
  echo "scan-image: REPORT-ONLY findings or errors for $image (exit $status); not failing the build." >&2
  [[ -n "${GITHUB_ACTIONS:-}" ]] && echo "::warning title=Image scan findings (report-only)::$image has fixable HIGH/CRITICAL findings. See the job log."
  exit 0
fi
echo "scan-image: FAIL $image (exit $status)" >&2
exit 1
