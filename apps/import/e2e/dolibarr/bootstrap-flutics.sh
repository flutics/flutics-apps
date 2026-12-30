#!/usr/bin/env bash
# Start throwaway Flutics v1.12.1 + Postgres and publish Business Suite apps (single publish pass).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
CORE_DIR="${CORE_DIR:-/home/ubuntu/flutics}"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
WORK="${FLUTICS_E2E_WORK:-/tmp/flutics-e2e}"
APPS_ROOT="${APPS_ROOT:-$(cd "$ROOT/../../../.." && pwd)}"

free_port() { python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()'; }

mkdir -p "$WORK"/{bin,pg,data,home,boot}
RESET_DB="${FLUTICS_E2E_RESET_DB:-1}"
if [ -f "$WORK/ports.env" ]; then
  read -r PG_PORT APP_PORT CONTENT_PORT <"$WORK/ports.env"
else
  PG_PORT=$(free_port)
  APP_PORT=$(free_port)
  CONTENT_PORT=$(free_port)
  echo "$PG_PORT $APP_PORT $CONTENT_PORT" >"$WORK/ports.env"
fi
PW="${FLUTICS_SEED_PASSWORD:-e2e-$(date +%s)}"
echo "$PW" >"$WORK/pw.txt"

CORE_VER="$(cd "$CORE_DIR" && git describe --tags --always 2>/dev/null || echo unknown)"
if [ ! -x "$WORK/bin/flutics" ] || [ ! -f "$WORK/bin/.core-version" ] || [ "$(cat "$WORK/bin/.core-version")" != "$CORE_VER" ]; then
  (cd "$CORE_DIR" && go build -o "$WORK/bin/flutics-server" ./cmd/flutics-server && go build -o "$WORK/bin/flutics" ./cmd/flutics)
  echo "$CORE_VER" >"$WORK/bin/.core-version"
fi

pkill -f "$WORK/bin/flutics-server" 2>/dev/null || true
sleep 1
if [ "$RESET_DB" = 1 ]; then
  if [ -d "$WORK/pg" ]; then
    "$PG_BIN/pg_ctl" -D "$WORK/pg" -m fast -w stop >/dev/null 2>&1 || true
  fi
  rm -rf "$WORK/pg" "$WORK/data" "$WORK/boot"
  rm -rf "$WORK/home/.flutics" 2>/dev/null || true
fi
mkdir -p "$WORK"/{bin,pg,data,home,boot}
if ! "$PG_BIN/pg_ctl" -D "$WORK/pg" status >/dev/null 2>&1; then
  "$PG_BIN/initdb" -D "$WORK/pg" -U flutics --auth=trust >/dev/null
  "$PG_BIN/pg_ctl" -D "$WORK/pg" -o "-p $PG_PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$WORK" -l "$WORK/pg.log" -w start >/dev/null
  "$PG_BIN/createdb" -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics
fi
FLUTICS_ADDR="127.0.0.1:$APP_PORT" FLUTICS_PUBLIC_URL="http://127.0.0.1:$APP_PORT" \
FLUTICS_CONTENT_ADDR="127.0.0.1:$CONTENT_PORT" FLUTICS_CONTENT_URL="http://127.0.0.1:$CONTENT_PORT" \
FLUTICS_DATABASE_URL="postgres://flutics@127.0.0.1:$PG_PORT/flutics?sslmode=disable" \
FLUTICS_DATA_DIR="$WORK/data" FLUTICS_SEED=true FLUTICS_SEED_PASSWORD="$PW" \
FLUTICS_WEB_DIR="$CORE_DIR/web/dist" FLUTICS_TOOLCHAIN_DIR="$CORE_DIR/web/dist-toolchain" \
  "$WORK/bin/flutics-server" >"$WORK/server.log" 2>&1 &
echo $! >"$WORK/server.pid"
for _ in $(seq 1 60); do curl -sf -m2 "http://127.0.0.1:$APP_PORT/readyz" >/dev/null && break; sleep 1; done

export HOME="$WORK/home"
rm -rf "$WORK/home/.flutics"
"$WORK/bin/flutics" login --url "http://127.0.0.1:$APP_PORT" --email admin@acme.test --password-stdin <"$WORK/pw.txt" >/dev/null
WS=acme-ops
FL="$WORK/bin/flutics"
# ponytail: dependency apps before import (subscribed actions must exist at publish time)
for app in inventory shipping production sales billing inbox command-center import; do
  "$FL" publish "$APPS_ROOT/apps/$app" --workspace "$WS" >/dev/null
done

groups_used=$(grep -rhoE "has_group\('[a-z-]+'\)|^\s+require: [a-z-]+" "$APPS_ROOT"/apps/*/flutics.yaml | grep -oE "[a-z]+(-[a-z]+)*" | grep -vxE "has|group|require" | sort -u)
for g in $groups_used; do
  "$PG_BIN/psql" -q -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics -c "
    insert into flutics.groups(workspace_id, name, slug) select w.id, '$g', '$g' from flutics.workspaces w where w.slug = '$WS' on conflict do nothing;
    insert into flutics.group_members(group_id, user_id) select g.id, u.id from flutics.groups g join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$WS'
      cross join flutics.users u where u.email = 'admin@acme.test' and g.slug = '$g' on conflict do nothing"
done

"$FL" action inventory save_location --args '{"code":"MAIN","name":"Armazém principal","kind":"warehouse","reservable":true}' >/dev/null
INV_SCHEMA=$("$PG_BIN/psql" -q -t -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics -c \
  "select a.schema_name from flutics.apps a join flutics.workspaces w on w.id = a.workspace_id where w.slug = '$WS' and a.slug = 'inventory' limit 1" | tr -d '[:space:]')
if [ -n "$INV_SCHEMA" ]; then
  "$PG_BIN/psql" -q -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics -c \
    "update ${INV_SCHEMA}.settings set default_location_id = (select id from ${INV_SCHEMA}.locations where code = 'MAIN' and deleted_at is null limit 1) where singleton = 'main'"
fi

echo "bootstrap-flutics ok FLUTICS_URL=http://127.0.0.1:$APP_PORT FLUTICS_CLI=$FL FLUTICS_PASSWORD_FILE=$WORK/pw.txt"