#!/usr/bin/env bash
# Publish apps/inbox/flutics.yaml on a migrated Flutics test database (Postgres 16 in CI).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MANIFEST="$ROOT/apps/inbox/flutics.yaml"
SMOKE_SRC="$ROOT/apps/inbox/tests/publish_schema_smoke_test.go"

resolve_flutics_core() {
	if [[ -n "${FLUTICS_CORE:-}" && -f "${FLUTICS_CORE}/go.mod" ]] \
		&& grep -q '^module github.com/flutics/flutics$' "${FLUTICS_CORE}/go.mod" 2>/dev/null; then
		return 0
	fi
	for cand in "$ROOT/../flutics" "$ROOT/../../flutics"; do
		if [[ -f "$cand/go.mod" ]] && grep -q '^module github.com/flutics/flutics$' "$cand/go.mod" 2>/dev/null; then
			FLUTICS_CORE="$cand"
			export FLUTICS_CORE
			return 0
		fi
	done
	echo "inbox_schema_migrate_test: set FLUTICS_CORE to a github.com/flutics/flutics checkout" >&2
	return 1
}

resolve_flutics_core

if [[ -f "${HOME}/.config/flutics/testpg.env" && -z "${FLUTICS_TEST_PG_URL:-}" ]]; then
	# shellcheck disable=SC1090
	source "${HOME}/.config/flutics/testpg.env"
	export FLUTICS_TEST_PG_URL FLUTICS_TEST_PG_APP_URL
fi

if [[ -z "${FLUTICS_TEST_PG_URL:-}" ]]; then
	echo "inbox_schema_migrate_test: FLUTICS_TEST_PG_URL required (or ~/.config/flutics/testpg.env)" >&2
	exit 2
fi

export FLUTICS_APPS_INBOX_MANIFEST="$MANIFEST"
export FLUTICS_APPS_INVENTORY_MANIFEST="$ROOT/apps/inventory/flutics.yaml"
export FLUTICS_APPS_SALES_MANIFEST="$ROOT/apps/sales/flutics.yaml"

DEST="$FLUTICS_CORE/internal/core/flutics_apps_inbox_test.go"
cp "$SMOKE_SRC" "$DEST"
trap 'rm -f "$DEST"' EXIT

TMPDB="$(mktemp)"
trap 'rm -f "$DEST" "$TMPDB"' EXIT
sed 's/go test -count=1 -p 2 -v \$PKGS/go test -count=1 -v $PKGS -run ^TestPublishFluticsAppsInboxSchema$/' \
	"$FLUTICS_CORE/scripts/test-db.sh" >"$TMPDB"
chmod +x "$TMPDB"

echo "inbox_schema_migrate_test: postgres version"
psql "$FLUTICS_TEST_PG_URL" -v ON_ERROR_STOP=1 -Atqc "SELECT version();"

(
	cd "$FLUTICS_CORE"
	export FLUTICS_TEST_PG_URL
	export FLUTICS_TEST_PG_APP_URL
	PKGS=./internal/core sh "$TMPDB"
)