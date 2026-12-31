#!/usr/bin/env bash
# Validate and dry-run apps in dependency order (one path per line in APPS_ORDER).
set -euo pipefail

: "${APPS_ORDER:?set APPS_ORDER file path}"
: "${FLUTICS_URL:?}"
: "${FLUTICS_TOKEN:?}"

workspace="${FLUTICS_WORKSPACE:-default}"

failures=()
while IFS= read -r app || [ -n "${app:-}" ]; do
  [ -z "$app" ] && continue
  slug=$(grep -E '^slug:' "$app/flutics.yaml" | head -1 | sed 's/^slug:[[:space:]]*//' | tr -d "'\"")
  echo "== $app ($slug)"
  if ! flutics validate "$app"; then
    echo "::error::Validation failed for $app ($slug)"
    failures+=("$slug: validation failed")
    continue
  fi
  if ! flutics publish "$app" --workspace "$workspace" --dry-run; then
    failures+=("$slug: dry-run failed")
  fi
done < "$APPS_ORDER"
if [ "${#failures[@]}" -gt 0 ]; then
  echo "::error::Check failures:"
  for f in "${failures[@]}"; do
    echo "  - $f"
  done
  exit 1
fi
