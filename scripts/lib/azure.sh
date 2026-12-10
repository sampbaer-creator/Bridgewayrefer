#!/usr/bin/env bash
# Shared helpers for the rollout and revision scripts. Source this file; it defines functions only.

# az_retry <az arguments...>
# Runs an az command and retries transient failures with exponential backoff. Use it only for reads and for
# idempotent writes (revision deactivate, traffic set, label add): never for `containerapp update`, which
# creates a revision and must not be repeated blindly.
az_retry() {
  local attempts="${AZ_RETRY_ATTEMPTS:-4}" delay="${AZ_RETRY_DELAY_SECONDS:-5}" attempt=1 output status
  while :; do
    status=0
    output="$(az "$@")" || status=$?
    if [[ "$status" -eq 0 ]]; then
      [[ -z "$output" ]] || printf '%s\n' "$output"
      return 0
    fi
    if (( attempt >= attempts )); then
      echo "az $1 $2 $3 failed after $attempt attempts (exit $status)" >&2
      return "$status"
    fi
    echo "az $1 $2 $3 failed (exit $status); retrying in ${delay}s ($attempt/$attempts)" >&2
    sleep "$delay"
    attempt=$((attempt + 1)); delay=$((delay * 2))
  done
}

# load_runtime_config [file]
# Reads KEY=VALUE lines into variables without executing the file. Unknown keys and malformed values are errors.
load_runtime_config() {
  local file="${1:-${RUNTIME_CONFIG:-infra/production-runtime.env}}" line key value
  [[ -f "$file" ]] || { echo "Runtime config $file not found" >&2; return 1; }
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    [[ "$line" =~ ^([A-Z_]+)=([0-9A-Za-z.]+)$ ]] || { echo "Malformed runtime config line: $line" >&2; return 1; }
    key="${BASH_REMATCH[1]}"; value="${BASH_REMATCH[2]}"
    case "$key" in
      API_CPU|WEB_CPU) [[ "$value" =~ ^(0\.25|0\.5|0\.75|1|1\.0|1\.25|1\.5|1\.75|2|2\.0)$ ]] || { echo "$key=$value is not a Consumption CPU size" >&2; return 1; } ;;
      API_MEMORY|WEB_MEMORY) [[ "$value" =~ ^[0-9]+(\.[0-9]+)?Gi$ ]] || { echo "$key=$value must look like 0.5Gi" >&2; return 1; } ;;
      API_MIN_REPLICAS|API_MAX_REPLICAS|WEB_MIN_REPLICAS|WEB_MAX_REPLICAS|WEB_COOLDOWN_SECONDS) [[ "$value" =~ ^[0-9]+$ ]] || { echo "$key must be a whole number" >&2; return 1; } ;;
      *) echo "Unknown runtime config key $key" >&2; return 1 ;;
    esac
    printf -v "$key" '%s' "$value"
  done < "$file"
  for key in API_CPU API_MEMORY API_MIN_REPLICAS API_MAX_REPLICAS WEB_CPU WEB_MEMORY WEB_MIN_REPLICAS WEB_MAX_REPLICAS WEB_COOLDOWN_SECONDS; do
    [[ -n "${!key:-}" ]] || { echo "Runtime config is missing $key" >&2; return 1; }
  done
  (( API_MIN_REPLICAS >= 1 )) || { echo "API_MIN_REPLICAS must be at least 1 while AlertWorker runs in the API" >&2; return 1; }
  (( API_MAX_REPLICAS >= API_MIN_REPLICAS && WEB_MAX_REPLICAS >= WEB_MIN_REPLICAS && WEB_MAX_REPLICAS >= 1 )) \
    || { echo "Max replicas must be at least min replicas (and at least 1)" >&2; return 1; }
}

# same_number <a> <b>: numeric equality for values such as 0.25 / 0.250 / 1 / 1.0
same_number() { awk -v a="$1" -v b="$2" 'BEGIN { exit !((a + 0) == (b + 0) && a != "" && b != "") }'; }

# same_memory <a> <b>: 0.5Gi == 0.50Gi
same_memory() { [[ "$1" == *Gi && "$2" == *Gi ]] && same_number "${1%Gi}" "${2%Gi}"; }

# annotate <error|warning|notice> <message>: GitHub annotation when running in Actions, plain text otherwise.
annotate() {
  local level="$1"; shift
  if [[ "${GITHUB_ACTIONS:-}" == "true" ]]; then echo "::$level::$*"; else echo "[$level] $*"; fi
  [[ -z "${GITHUB_STEP_SUMMARY:-}" || "$level" == notice ]] || echo "- **$level**: $*" >> "$GITHUB_STEP_SUMMARY"
}
