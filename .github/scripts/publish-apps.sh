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

read_slug() {
  grep -E '^slug:' "$1/flutics.yaml" | head -1 | sed 's/^version://;s/^slug:[[:space:]]*//' | sed 's/^slug:[[:space:]]*//' | tr -d "'\""
}

while IFS= read -r app || [ -n "${app:-}" ]; do
  [ -z "$app" ] && continue
  slug=$(grep -E '^slug:' "$app/flutics.yaml" | head -1 | sed 's/^slug:[[:space:]]*//' | tr -d "'\"")
  echo "== $app ($slug)"
  if ! flutics validate "$app"; then
    echo "::error::Validation failed for $app ($slug)"
    exit 1
  fi
  if [ "$mode" = "dry-run" ]; then
    flutics publish "$app" --workspace "$workspace" --dry-run
    continue
  fi
  if [ "$mode" != "publish" ]; then
    continue
  fi
  if [ "$(is_changed "$app")" = "no" ] && flutics apps get "$slug" --workspace "$workspace" >/dev/null 2>&1; then
    echo "skip: $slug already published"
    continue
  fi
  flutics publish "$app" --workspace "$workspace"
done < "$APPS_ORDER"