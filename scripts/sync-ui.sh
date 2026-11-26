#!/usr/bin/env bash
# ponytail: inventory publish (MCP BuildFiles) only sees apps/<slug>/src; sync canonical packages/ui into src/flutics-ui.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP="${1:-inventory}"
SRC="$ROOT/packages/ui/src"
DST="$ROOT/apps/$APP/src/flutics-ui"
CHECK=false
[[ "${1:-}" == "--check" ]] && CHECK=true && APP="${2:-inventory}" && DST="$ROOT/apps/$APP/src/flutics-ui"

if [[ ! -d "$SRC" ]]; then
  echo "sync-ui.sh: missing $SRC" >&2
  exit 1
fi

sync_copy() {
  local from="$1" to="$2"
  mkdir -p "$to"
  cp -a "$from/." "$to/"
}

tmpdir="$(mktemp -d)"
trap 'rm -rf "$tmpdir"' EXIT
sync_copy "$SRC" "$tmpdir"

if $CHECK; then
  if [[ ! -d "$DST" ]]; then
    echo "sync-ui.sh: $DST missing (run scripts/sync-ui.sh $APP)" >&2
    exit 1
  fi
  if ! diff -qr "$tmpdir" "$DST" >/dev/null; then
    echo "sync-ui.sh: apps/$APP/src/flutics-ui is out of date (run scripts/sync-ui.sh $APP)" >&2
    diff -qr "$tmpdir" "$DST" >&2 || true
    exit 1
  fi
  echo "sync-ui.sh: apps/$APP/src/flutics-ui ok"
  exit 0
fi

rm -rf "$DST"
sync_copy "$tmpdir" "$DST"
echo "sync-ui.sh: synced packages/ui -> apps/$APP/src/flutics-ui"