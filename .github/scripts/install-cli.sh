#!/usr/bin/env bash
# Build the Flutics CLI from flutics/flutics in CI (never on the cell).
set -euo pipefail

: "${GITHUB_TOKEN:?set GITHUB_TOKEN for cloning flutics/flutics}"

ref="${FLUTICS_CLI_REF:-main}"
repo="${FLUTICS_CLI_REPO:-flutics/flutics}"
dest="${RUNNER_TEMP:-/tmp}/bin"
mkdir -p "$dest"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

git clone --quiet --depth 1 \
  "https://x-access-token:${GITHUB_TOKEN}@github.com/${repo}.git" "$tmp/core"
(
  cd "$tmp/core"
  if [ "$ref" != "main" ]; then
    git fetch --depth 1 origin "$ref"
    git checkout FETCH_HEAD
  fi
  go build -trimpath -ldflags="-s -w" -o "$dest/flutics" ./cmd/flutics
)

echo "$dest" >> "${GITHUB_PATH:?GITHUB_PATH unset}"
echo "built flutics CLI from ${repo}@${ref}"