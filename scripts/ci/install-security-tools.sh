#!/usr/bin/env bash
# Installs pinned gitleaks and trivy for CI (Linux x86_64 runners) and verifies each download's SHA-256
# before anything is extracted. No third-party GitHub Action is involved.
#
# Updating a tool: change the version, download the release's *_checksums.txt over HTTPS, copy the
# matching linux-64bit line into the SHA below, and re-run tests/ci/gates-selftest.sh.
#
# Usage: scripts/ci/install-security-tools.sh [destination-dir]
# Adds the destination to $GITHUB_PATH when running in GitHub Actions.
set -Eeuo pipefail

GITLEAKS_VERSION="8.30.1"
GITLEAKS_SHA256="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb"
TRIVY_VERSION="0.77.0"
TRIVY_SHA256="c9504e6ff8184b91e8e7266c84ad8538f76347f1e5488e07cb083855883cd9a6"

dest="${1:-${RUNNER_TEMP:-/tmp}/security-tools/bin}"

if [[ "${INSTALL_TOOLS_ALLOW_ANY_PLATFORM:-0}" != "1" ]]; then
  [[ "$(uname -s)" == "Linux" && "$(uname -m)" == "x86_64" ]] || { echo "install-security-tools: Linux x86_64 only (got $(uname -s) $(uname -m))" >&2; exit 1; }
fi

work="$(mktemp -d "${TMPDIR:-/tmp}/bw-tools.XXXXXX")"
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$dest"

fetch_verified() { # fetch_verified <url> <sha256> <output-file>
  curl --fail --silent --show-error --location --retry 3 --retry-delay 2 --max-time 120 --output "$3" "$1"
  if ! echo "$2  $3" | sha256sum --check --status; then
    echo "install-security-tools: SHA-256 mismatch for $1" >&2
    echo "  expected $2" >&2
    echo "  actual   $(sha256sum "$3" | cut -d' ' -f1)" >&2
    exit 1
  fi
}

fetch_verified "https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz" "$GITLEAKS_SHA256" "$work/gitleaks.tgz"
fetch_verified "https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/trivy_${TRIVY_VERSION}_Linux-64bit.tar.gz" "$TRIVY_SHA256" "$work/trivy.tgz"

mkdir "$work/gl" "$work/tv"
tar -xzf "$work/gitleaks.tgz" -C "$work/gl" gitleaks
tar -xzf "$work/trivy.tgz" -C "$work/tv" trivy
install -m 0755 "$work/gl/gitleaks" "$dest/gitleaks"
install -m 0755 "$work/tv/trivy" "$dest/trivy"

[[ -n "${GITHUB_PATH:-}" ]] && echo "$dest" >> "$GITHUB_PATH"
echo "Installed gitleaks ${GITLEAKS_VERSION} and trivy ${TRIVY_VERSION} into $dest"
