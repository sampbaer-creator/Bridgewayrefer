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
  (( WEB_COOLDOWN_SECONDS >= 1 )) || { echo "WEB_COOLDOWN_SECONDS must be at least 1" >&2; return 1; }
  load_approved_limits
}

# load_approved_limits [file]
# Reads the owner-approved ceilings (infra/approved-limits.env) and fails when the loaded runtime config exceeds any
# of them. Called by load_runtime_config, so every deployment, check and test enforces the limits.
load_approved_limits() {
  local file="${1:-${APPROVED_LIMITS:-infra/approved-limits.env}}" line key value over=""
  [[ -f "$file" ]] || { echo "Approved limits file $file not found" >&2; return 1; }
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    [[ -z "$line" || "$line" == \#* ]] && continue
    [[ "$line" =~ ^(MAX_(API_CPU|WEB_CPU|API_MEMORY|WEB_MEMORY|API_REPLICAS|WEB_REPLICAS|WEB_MIN_REPLICAS|WEB_COOLDOWN_SECONDS))=([0-9.]+(Gi)?)$ ]] \
      || { echo "Malformed approved limit line: $line" >&2; return 1; }
    printf -v "${BASH_REMATCH[1]}" '%s' "${BASH_REMATCH[3]}"
  done < "$file"
  for key in MAX_API_CPU MAX_WEB_CPU MAX_API_MEMORY MAX_WEB_MEMORY MAX_API_REPLICAS MAX_WEB_REPLICAS MAX_WEB_MIN_REPLICAS MAX_WEB_COOLDOWN_SECONDS; do
    [[ -n "${!key:-}" ]] || { echo "Approved limits are missing $key" >&2; return 1; }
  done
  not_above "$API_CPU" "$MAX_API_CPU" || over+="API_CPU $API_CPU > $MAX_API_CPU; "
  not_above "$WEB_CPU" "$MAX_WEB_CPU" || over+="WEB_CPU $WEB_CPU > $MAX_WEB_CPU; "
  not_above "${API_MEMORY%Gi}" "${MAX_API_MEMORY%Gi}" || over+="API_MEMORY $API_MEMORY > $MAX_API_MEMORY; "
  not_above "${WEB_MEMORY%Gi}" "${MAX_WEB_MEMORY%Gi}" || over+="WEB_MEMORY $WEB_MEMORY > $MAX_WEB_MEMORY; "
  not_above "$API_MAX_REPLICAS" "$MAX_API_REPLICAS" || over+="API_MAX_REPLICAS $API_MAX_REPLICAS > $MAX_API_REPLICAS; "
  not_above "$WEB_MAX_REPLICAS" "$MAX_WEB_REPLICAS" || over+="WEB_MAX_REPLICAS $WEB_MAX_REPLICAS > $MAX_WEB_REPLICAS; "
  not_above "$WEB_MIN_REPLICAS" "$MAX_WEB_MIN_REPLICAS" || over+="WEB_MIN_REPLICAS $WEB_MIN_REPLICAS > $MAX_WEB_MIN_REPLICAS; "
  not_above "$WEB_COOLDOWN_SECONDS" "$MAX_WEB_COOLDOWN_SECONDS" || over+="WEB_COOLDOWN_SECONDS $WEB_COOLDOWN_SECONDS > $MAX_WEB_COOLDOWN_SECONDS; "
  [[ -z "$over" ]] || { echo "Runtime config exceeds the approved limits in $file: ${over%; }" >&2; return 1; }
}

# not_above <value> <limit>: numeric value <= limit
not_above() { awk -v a="$1" -v b="$2" 'BEGIN { exit !(a != "" && b != "" && (a + 0) <= (b + 0)) }'; }

# same_number <a> <b>: numeric equality for values such as 0.25 / 0.250 / 1 / 1.0
same_number() { awk -v a="$1" -v b="$2" 'BEGIN { exit !((a + 0) == (b + 0) && a != "" && b != "") }'; }

# same_memory <a> <b>: 0.5Gi == 0.50Gi
same_memory() { [[ "$1" == *Gi && "$2" == *Gi ]] && same_number "${1%Gi}" "${2%Gi}"; }

# annotate <error|warning|notice> <message>: GitHub annotation when running in Actions, plain text otherwise.
annotate() {
  local level="$1"; shift
  if [[ "${GITHUB_ACTIONS:-}" == "true" ]]; then echo "::$level::$*"; else echo "[$level] $*"; fi
  [[ -z "${GITHUB_STEP_SUMMARY:-}" || "$level" == notice ]] || echo "- **$level**: $*" >> "$GITHUB_STEP_SUMMARY"
  # The infrastructure watch forwards errors and warnings to the private alert log (scripts/watch-report.sh).
  [[ -z "${WATCH_REPORT:-}" || "$level" == notice ]] || echo "$level: $*" >> "$WATCH_REPORT"
}
