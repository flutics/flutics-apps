#!/usr/bin/env bash
# Validate and publish apps in dependency order (one path per line in APPS_ORDER).
set -euo pipefail

: "${APPS_ORDER:?set APPS_ORDER file path}"
: "${CHANGED_JSON:?set CHANGED_JSON json array of changed app dirs}"
: "${FLUTICS_URL:?}"
: "${FLUTICS_TOKEN:?}"

workspace="${FLUTICS_WORKSPACE:-default}"
event="${GITHUB_EVENT_NAME:-}"
mode="none"
if [ "$event" = "pull_request" ]; then
  mode="dry-run"
elif [ "$event" = "push" ] && [ "${GITHUB_REF:-}" = "refs/heads/main" ]; then
  mode="publish"
elif [ "$event" = "workflow_dispatch" ]; then
  mode="publish"
fi

is_changed() {
  python3 -c 'import json,sys; print("yes" if sys.argv[1] in json.loads(sys.argv[2]) else "no")' "$1" "$CHANGED_JSON"
}

cell_matches() {
  flutics apps get "$1" --workspace "$workspace" 2>/dev/null | python3 -c '
import json, sys
try:
    cell = json.load(sys.stdin).get("manifest_yaml", "")
except ValueError:
    sys.exit(1)
sys.exit(0 if cell.strip() == open(sys.argv[1]).read().strip() else 1)' "$2/flutics.yaml"
}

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
  if [ "$mode" = "dry-run" ]; then
    if ! flutics publish "$app" --workspace "$workspace" --dry-run; then
      failures+=("$slug: dry-run failed")
    fi
    continue
  fi
  if [ "$mode" != "publish" ]; then
    continue
  fi
  # Republish when the directory changed, the app is missing on the cell, or the cell's manifest differs
  # from this checkout (a publish that failed or was skipped earlier would otherwise stay stale).
  if [ "$(is_changed "$app")" = "no" ] && cell_matches "$slug" "$app"; then
    echo "skip: $slug already published"
    continue
  fi
  publish_log=$(mktemp)
  if ! flutics publish "$app" --workspace "$workspace" >"$publish_log" 2>&1; then
    last=$(grep -E '^(error:|unprocessable)' "$publish_log" | tail -1 || tail -1 "$publish_log")
    echo "$last"
    failures+=("$slug: $last")
  else
    cat "$publish_log"
  fi
  rm -f "$publish_log"
done < "$APPS_ORDER"
if [ "${#failures[@]}" -gt 0 ]; then
  echo "::error::Publish failures:"
  for f in "${failures[@]}"; do
    echo "  - $f"
  done
  exit 1
fi