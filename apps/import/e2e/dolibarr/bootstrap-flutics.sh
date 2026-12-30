#!/usr/bin/env bash
# Start throwaway Flutics v1.12.0 + Postgres and publish Business Suite apps (two-phase subscribe bootstrap).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
CORE_DIR="${CORE_DIR:-/home/ubuntu/flutics}"
PG_BIN="${PG_BIN:-/usr/lib/postgresql/16/bin}"
WORK="${FLUTICS_E2E_WORK:-/tmp/flutics-e2e}"
APPS_ROOT="${APPS_ROOT:-$(cd "$ROOT/../../../.." && pwd)}"

strip_subs_only() {
  python3 - "$1" "$2" <<'PY'
import sys, shutil
from pathlib import Path
src, dst = Path(sys.argv[1]), Path(sys.argv[2])
lines = (src / "flutics.yaml").read_text().splitlines()
out, skip = [], False
for line in lines:
    if line.startswith("subscribes:"):
        skip = True
        continue
    if skip:
        if line and not line.startswith(" "):
            skip = False
        else:
            continue
    out.append(line)
(dst / "flutics.yaml").write_text("\n".join(out) + "\n")
for item in src.iterdir():
    if item.name in ("node_modules", "flutics.yaml"):
        continue
    t = dst / item.name
    if item.is_dir():
        shutil.copytree(item, t, dirs_exist_ok=True)
    else:
        shutil.copy2(item, t)
PY
}

free_port() { python3 -c 'import socket;s=socket.socket();s.bind(("127.0.0.1",0));print(s.getsockname()[1]);s.close()'; }

mkdir -p "$WORK"/{bin,pg,data,home,boot}
PG_PORT=$(free_port); APP_PORT=$(free_port); CONTENT_PORT=$(free_port)
PW="${FLUTICS_SEED_PASSWORD:-e2e-$(date +%s)}"
echo "$PW" >"$WORK/pw.txt"
echo "$PG_PORT $APP_PORT $CONTENT_PORT" >"$WORK/ports.env"

if [ ! -x "$WORK/bin/flutics" ]; then
  (cd "$CORE_DIR" && go build -o "$WORK/bin/flutics-server" ./cmd/flutics-server && go build -o "$WORK/bin/flutics" ./cmd/flutics)
fi

if ! "$PG_BIN/pg_ctl" -D "$WORK/pg" status >/dev/null 2>&1; then
  rm -rf "$WORK/pg"; "$PG_BIN/initdb" -D "$WORK/pg" -U flutics --auth=trust >/dev/null
  "$PG_BIN/pg_ctl" -D "$WORK/pg" -o "-p $PG_PORT -c listen_addresses=127.0.0.1 -c unix_socket_directories=$WORK" -l "$WORK/pg.log" -w start >/dev/null
  "$PG_BIN/createdb" -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics
fi

pkill -f "$WORK/bin/flutics-server" 2>/dev/null || true
FLUTICS_ADDR="127.0.0.1:$APP_PORT" FLUTICS_PUBLIC_URL="http://127.0.0.1:$APP_PORT" \
FLUTICS_CONTENT_ADDR="127.0.0.1:$CONTENT_PORT" FLUTICS_CONTENT_URL="http://127.0.0.1:$CONTENT_PORT" \
FLUTICS_DATABASE_URL="postgres://flutics@127.0.0.1:$PG_PORT/flutics?sslmode=disable" \
FLUTICS_DATA_DIR="$WORK/data" FLUTICS_SEED=true FLUTICS_SEED_PASSWORD="$PW" \
FLUTICS_WEB_DIR="$CORE_DIR/web/dist" FLUTICS_TOOLCHAIN_DIR="$CORE_DIR/web/dist-toolchain" \
  "$WORK/bin/flutics-server" >"$WORK/server.log" 2>&1 &
echo $! >"$WORK/server.pid"
for _ in $(seq 1 60); do curl -sf -m2 "http://127.0.0.1:$APP_PORT/readyz" >/dev/null && break; sleep 1; done

export HOME="$WORK/home"
"$WORK/bin/flutics" login --url "http://127.0.0.1:$APP_PORT" --email admin@acme.test --password-stdin <"$WORK/pw.txt" >/dev/null
WS=acme-ops
FL="$WORK/bin/flutics"
for app in inventory shipping production sales billing; do
  strip_subs_only "$APPS_ROOT/apps/$app" "$WORK/boot/$app"
  "$FL" publish "$WORK/boot/$app" --workspace "$WS" >/dev/null
done
for app in inbox import command-center sales billing production shipping inventory; do
  "$FL" publish "$APPS_ROOT/apps/$app" --workspace "$WS" >/dev/null
done

groups_used=$(grep -rhoE "has_group\('[a-z-]+'\)|^\s+require: [a-z-]+" "$APPS_ROOT"/apps/*/flutics.yaml | grep -oE "[a-z]+(-[a-z]+)*" | grep -vxE "has|group|require" | sort -u)
for g in $groups_used; do
  "$PG_BIN/psql" -q -h 127.0.0.1 -p "$PG_PORT" -U flutics flutics -c "
    insert into flutics.groups(workspace_id, name, slug) select w.id, '$g', '$g' from flutics.workspaces w where w.slug = '$WS' on conflict do nothing;
    insert into flutics.group_members(group_id, user_id) select g.id, u.id from flutics.groups g join flutics.workspaces w on w.id = g.workspace_id and w.slug = '$WS'
      cross join flutics.users u where u.email = 'admin@acme.test' and g.slug = '$g' on conflict do nothing"
done

echo "bootstrap-flutics ok FLUTICS_URL=http://127.0.0.1:$APP_PORT FLUTICS_CLI=$FL FLUTICS_PASSWORD_FILE=$WORK/pw.txt"