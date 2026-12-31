#!/usr/bin/env bash
# Proves the whole suite installs into an empty workspace, in dependency order, with no stripped copies.
# Builds core from origin/main of a local flutics checkout, starts it on a throwaway Postgres 16 and
# publishes every app in apps/ with the real manifests. Nothing here touches a running server.
# Needs: go, jq, python3, a Postgres 16 bin dir (PG_BIN), and a flutics checkout (CORE_DIR) whose
# web/dist and web/dist-toolchain are already built (no npm build runs here).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
CORE_DIR="${CORE_DIR:-$ROOT/../flutics}"
[ -d "$CORE_DIR/.git" ] || { echo "fresh-install: set CORE_DIR to a flutics checkout" >&2; exit 2; }
PG_BIN="${PG_BIN:-$(dirname "$(command -v initdb || echo "$HOME/.local/share/mise/installs/postgres/16.16/bin/initdb")")}"
[ -x "$PG_BIN/initdb" ] || { echo "fresh-install: set PG_BIN to a Postgres bin dir" >&2; exit 2; }

WORK="$(mktemp -d)"
PIDS=()
cleanup() {
  for p in "${PIDS[@]:-}"; do [ -n "$p" ] && kill "$p" 2>/dev/null || true; done
  [ -x "$PG_BIN/pg_ctl" ] && "$PG_BIN/pg_ctl" -D "$WORK/pg" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$WORK"
}
trap cleanup EXIT

free_port() { python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])'; }
PG_PORT=$(free_port); APP_PORT=$(free_port); CONTENT_PORT=$(free_port)
PASSWORD="fresh-install-$RANDOM$RANDOM"

echo "== build core from origin/main"
git -C "$CORE_DIR" fetch -q origin main
mkdir "$WORK/core" "$WORK/bin"
git -C "$CORE_DIR" archive origin/main | tar -x -C "$WORK/core"
(cd "$WORK/core" && go build -o "$WORK/bin/flutics-server" ./cmd/flutics-server && go build -o "$WORK/bin/flutics" ./cmd/flutics)

echo "== empty Postgres on :$PG_PORT"
"$PG_BIN/initdb" -D "$WORK/pg" -U flutics --auth=trust >/dev/null
"$PG_BIN/pg_ctl" -D "$WORK/pg" -o "-p $PG_PORT -k $WORK -c listen_addresses=127.0.0.1" -l "$WORK/pg.log" -w start >/dev/null
"$PG_BIN/createdb" -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics

echo "== core server on :$APP_PORT (seed creates an empty workspace, no apps)"
FLUTICS_ADDR="127.0.0.1:$APP_PORT" FLUTICS_PUBLIC_URL="http://localhost:$APP_PORT" \
FLUTICS_CONTENT_ADDR="127.0.0.1:$CONTENT_PORT" FLUTICS_CONTENT_URL="http://127.0.0.1:$CONTENT_PORT" \
FLUTICS_DATABASE_URL="postgres://flutics@127.0.0.1:$PG_PORT/flutics?sslmode=disable" \
FLUTICS_DATA_DIR="$WORK/data" FLUTICS_SEED=true FLUTICS_SEED_PASSWORD="$PASSWORD" \
FLUTICS_WEB_DIR="$CORE_DIR/web/dist" FLUTICS_TOOLCHAIN_DIR="$CORE_DIR/web/dist-toolchain" \
  "$WORK/bin/flutics-server" >"$WORK/server.log" 2>&1 &
PIDS+=($!)
for _ in $(seq 60); do curl -sf -m2 "http://127.0.0.1:$APP_PORT/readyz" >/dev/null && break; sleep 1; done
curl -sf -m2 "http://127.0.0.1:$APP_PORT/readyz" >/dev/null || { tail -20 "$WORK/server.log"; echo "fresh-install: server did not start" >&2; exit 1; }

export HOME="$WORK/home"; mkdir -p "$HOME"   # keep the CLI session out of the real home
FL="$WORK/bin/flutics"; WS=acme-ops
"$FL" login --url "http://127.0.0.1:$APP_PORT" --email admin@acme.test --password-stdin <<<"$PASSWORD" >/dev/null
BEFORE=$("$FL" apps list --workspace "$WS" 2>&1) || { echo "$BEFORE" >&2; exit 1; }
for app in "$ROOT"/apps/*/; do
  grep -qw "$(basename "$app")" <<<"$BEFORE" && { echo "fresh-install: workspace is not empty" >&2; exit 1; }
done

echo "== publish in dependency order"
cd "$ROOT"
mapfile -t ORDER < <(python3 .github/scripts/publish_order.py --all)
printf '   %s\n' "${ORDER[@]}"
for app in "${ORDER[@]}"; do
  "$FL" publish "$app" --workspace "$WS" --allow-raw-sql >"$WORK/publish.log" 2>&1 || { cat "$WORK/publish.log"; echo "fresh-install: FAILED at $app" >&2; exit 1; }
  echo "ok $app"
done

AFTER=$("$FL" apps list --workspace "$WS")
for app in "${ORDER[@]}"; do
  grep -qw "$(basename "$app")" <<<"$AFTER" || { echo "$AFTER" >&2; echo "fresh-install: $app missing from the workspace" >&2; exit 1; }
done
echo "fresh-install: ok (${#ORDER[@]} apps)"

umask 077; printf '%s' "$PASSWORD" >"$WORK/pw"
export FLUTICS_PSQL="$PG_BIN/psql -q -h 127.0.0.1 -p $PG_PORT -U flutics flutics" FLUTICS_CLI="$FL" FLUTICS_URL="http://127.0.0.1:$APP_PORT" \
  FLUTICS_EMAIL=admin@acme.test FLUTICS_PASSWORD_FILE="$WORK/pw" FLUTICS_WORKSPACE="$WS"

# The tests and the demo act as the seeded admin, who needs every workspace group the apps check
# (has_group, require:). This SQL is local test setup, not part of the demo script.
seed_groups() {
  local groups_used g
  groups_used=$(grep -rhoE "has_group\('[a-z-]+'\)|^\s+require: [a-z-]+" "$ROOT"/apps/*/flutics.yaml | grep -oE "[a-z]+(-[a-z]+)*" | grep -vxE "has|group|require" | sort -u)
  for g in $groups_used; do
    "$PG_BIN/psql" -q -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics -c "
      insert into flutics.groups(workspace_id, name, slug) select w.id, '$g', '$g' from flutics.workspaces w where w.slug = '$WS' on conflict do nothing;
      insert into flutics.group_members(group_id, user_id) select g.id, u.id from flutics.groups g join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$WS'
        cross join flutics.users u where u.email = 'admin@acme.test' and g.slug = '$g' on conflict do nothing"
  done
}

# BEHAVIOR=1 also runs tests/behavior/*.sh against this fresh server.
if [ "${BEHAVIOR:-0}" = 1 ]; then
  seed_groups
  # production-work-orders.sh also logs in as the seeded sales (alex) and finance (casey) users.
  "$PG_BIN/psql" -q -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics -c "insert into flutics.group_members(group_id, user_id)
    select g.id, u.id from flutics.groups g join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$WS'
    join flutics.users u on (u.email, g.slug) in (('alex@acme.test', 'sales'), ('casey@acme.test', 'finance')) on conflict do nothing"
  failed=()
  for t in "$ROOT"/tests/behavior/*.sh; do
    [ "$(basename "$t")" = lib.sh ] && continue
    echo "== $(basename "$t")"
    bash "$t" || failed+=("$(basename "$t")")
  done
  [ "${#failed[@]}" = 0 ] || { echo "fresh-install: behavior tests failed: ${failed[*]}" >&2; exit 1; }
  echo "fresh-install: behavior tests ok"
fi

# DEMO=1 builds the Helioforma company, proves an interrupted run resumes, and proves a clean
# rerun with --clear-sample creates no rows, then checks every link and Command Center KPI.
if [ "${DEMO:-0}" = 1 ]; then
  seed_groups
  echo "== demo company (interrupted run)"
  set +e
  node "$ROOT/scripts/demo-company/run.mjs" --workspace "$WS" --clear-sample --stop-after 600
  interrupted=$?
  set -e
  [ "$interrupted" = 75 ] || { echo "fresh-install: demo did not stop after 600 actions (exit $interrupted)" >&2; exit 1; }
  echo "== demo company (resume)"
  node "$ROOT/scripts/demo-company/run.mjs" --workspace "$WS"
  BEFORE=$(node "$ROOT/scripts/demo-company/counts.mjs" --workspace "$WS")
  echo "== demo company (clean rerun)"
  node "$ROOT/scripts/demo-company/run.mjs" --workspace "$WS" --clear-sample
  AFTER=$(node "$ROOT/scripts/demo-company/counts.mjs" --workspace "$WS")
  if [ "$BEFORE" != "$AFTER" ]; then
    echo "fresh-install: clean rerun changed row counts" >&2
    diff <(jq -S . <<<"$BEFORE") <(jq -S . <<<"$AFTER") >&2 || true
    exit 1
  fi
  echo "fresh-install: clean rerun created nothing (counts: $AFTER)"
  node "$ROOT/scripts/demo-company/check.mjs" --workspace "$WS"
  echo "fresh-install: demo company ok"
fi
