#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

# no personal email addresses or old branding in staged files
FORBIDDEN='Meadow|@gmail\.com|@hotmail\.com|@outlook\.com|@yahoo\.com'
# old personal identifiers, base64 so this file never contains them
IDENT_B64='YWxsYW5icnV8YWxsYW5icnxicnVuc3RlaW4='
FORBIDDEN+="|$(printf %s "$IDENT_B64" | base64 -d)"
STAGED=()
if git rev-parse --git-dir >/dev/null 2>&1; then
  mapfile -t STAGED < <(git diff --cached --name-only --diff-filter=ACMR 2>/dev/null || true)
fi

if ((${#STAGED[@]})); then
  for f in "${STAGED[@]}"; do
    [[ -f "$f" ]] || continue
  case "$f" in scripts/check.sh|.githooks/*) continue ;; esac
    if grep -qiE "$FORBIDDEN" "$f"; then
      echo "check.sh: forbidden term in staged file: $f" >&2
      exit 1
    fi
  done
fi

npm run typecheck

if [[ -x "$ROOT/scripts/sync-ui.sh" ]]; then
  for dir in "$ROOT"/apps/*/src/flutics-ui; do
    [[ -d "$dir" ]] || continue
    app="${dir#"$ROOT"/apps/}"; app="${app%%/*}"
    # Frozen apps keep their published copy; syncing would republish them.
    case " legal marketing people roadmap " in *" $app "*) continue ;; esac
    "$ROOT/scripts/sync-ui.sh" --check "$app"
  done
fi

flutics_validate() {
  local app_dir="$1"
  if command -v flutics >/dev/null 2>&1; then
    flutics validate "$app_dir"
    return
  fi
  if [[ -f "$ROOT/../flutics/go.mod" ]]; then
    (cd "$ROOT/../flutics" && go run ./cmd/flutics validate "$app_dir")
    return
  fi
  echo "check.sh: skip flutics validate (no flutics on PATH, no ../flutics checkout)" >&2
}

if ((${#STAGED[@]})); then
  mapfile -t APPS < <(printf '%s\n' "${STAGED[@]}" | grep -E '^apps/[^/]+/' | cut -d/ -f1,2 | sort -u || true)
  if ((${#APPS[@]})); then
    for app in "${APPS[@]}"; do
      if [[ -f "$app/flutics.yaml" ]]; then
        flutics_validate "$ROOT/$app"
        if command -v flutics >/dev/null 2>&1; then
          flutics build "$ROOT/$app" >/dev/null
        elif [[ -f "$ROOT/../flutics/go.mod" ]]; then
          (cd "$ROOT/../flutics" && go run ./cmd/flutics build "$ROOT/$app") >/dev/null
        fi
      fi
    done
  fi
fi

echo "check.sh: ok"