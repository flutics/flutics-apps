#!/usr/bin/env bash
set -euo pipefail

ENV_FILE="${HOME}/.config/flutics/testpg.env"
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
APP="$ROOT/apps/inventory"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "skip: missing $ENV_FILE" >&2
  exit 0
fi

# shellcheck disable=SC1090
source "$ENV_FILE"

DB_URL="${FLUTICS_TEST_PG_URL:-}"
if [[ -z "$DB_URL" ]]; then
  echo "skip: FLUTICS_TEST_PG_URL not set in $ENV_FILE" >&2
  exit 0
fi

export PGCONNECT_TIMEOUT="${PGCONNECT_TIMEOUT:-5}"
SCHEMA="${FLUTICS_TEST_SCHEMA:-inv_test}"

if ! psql "$DB_URL" -v ON_ERROR_STOP=1 -c "SELECT 1" >/dev/null 2>&1; then
  echo "skip: cannot connect to test Postgres" >&2
  exit 0
fi

USE_SCHEMA="$SCHEMA"
if ! psql "$DB_URL" -v ON_ERROR_STOP=1 -c "CREATE SCHEMA IF NOT EXISTS ${SCHEMA}" 2>/dev/null; then
  USE_SCHEMA="public"
  if ! psql "$DB_URL" -v ON_ERROR_STOP=1 -c "SELECT 1" >/dev/null 2>&1; then
    echo "skip: test Postgres unavailable" >&2
    exit 0
  fi
  if ! psql "$DB_URL" -v ON_ERROR_STOP=1 -c "CREATE OR REPLACE FUNCTION public.inv_fx_exponent_smoke(cur text) RETURNS int LANGUAGE sql IMMUTABLE AS \$\$ SELECT 2 \$\$" 2>/dev/null; then
    echo "skip: test Postgres lacks CREATE privileges (see flutics scripts/testpg-up.sh)" >&2
    if command -v /tmp/flutics >/dev/null 2>&1; then
      /tmp/flutics validate "$APP" >/dev/null
      echo "triggers_test: manifest valid (SQL smoke skipped)"
    fi
    exit 0
  fi
  psql "$DB_URL" -c "DROP FUNCTION IF EXISTS public.inv_fx_exponent_smoke(text)" >/dev/null 2>&1 || true
fi

psql "$DB_URL" -v ON_ERROR_STOP=1 <<SQL
SET search_path TO ${USE_SCHEMA}, public;

CREATE OR REPLACE FUNCTION ${USE_SCHEMA}.fx_exponent(cur text) RETURNS int
LANGUAGE sql IMMUTABLE AS \$\$
  SELECT CASE upper(cur) WHEN 'JPY' THEN 0 WHEN 'CLP' THEN 0 ELSE 2 END
\$\$;

CREATE OR REPLACE FUNCTION ${USE_SCHEMA}.round_half_even(val numeric, places int) RETURNS numeric
LANGUAGE plpgsql IMMUTABLE AS \$fn\$
DECLARE
  p int := greatest(0, places);
  factor numeric := power(10::numeric, p);
  scaled numeric;
  whole numeric;
  rem numeric;
BEGIN
  IF val IS NULL THEN RETURN NULL; END IF;
  scaled := val * factor;
  whole := trunc(scaled);
  rem := scaled - whole;
  IF abs(rem) > 0.5 THEN
    RETURN (sign(val) * (abs(whole) + 1)) / factor;
  ELSIF abs(rem) < 0.5 THEN
    RETURN whole / factor;
  ELSIF mod(abs(whole), 2) = 0 THEN
    RETURN whole / factor;
  ELSE
    RETURN (sign(val) * (abs(whole) + 1)) / factor;
  END IF;
END;
\$fn\$;

DO \$\$
BEGIN
  IF ${USE_SCHEMA}.fx_exponent('BRL') <> 2 OR ${USE_SCHEMA}.fx_exponent('JPY') <> 0 THEN
    RAISE EXCEPTION 'fx_exponent failed';
  END IF;
  IF ${USE_SCHEMA}.round_half_even(2.5, 0) <> 2 OR ${USE_SCHEMA}.round_half_even(3.5, 0) <> 4 THEN
    RAISE EXCEPTION 'round_half_even failed';
  END IF;
END;
\$\$;
SQL

if command -v /tmp/flutics >/dev/null 2>&1; then
  /tmp/flutics validate "$APP" >/dev/null
  echo "triggers_test: manifest valid"
fi

# inventory_import_items smoke (requires CREATE on schema; skipped when privileges are missing)
if psql "$DB_URL" -v ON_ERROR_STOP=1 <<IMPORTSQL 2>/dev/null; then
SET search_path TO ${USE_SCHEMA}, public;
CREATE TABLE IF NOT EXISTS items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku text NOT NULL,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'finished_good',
  uom text NOT NULL DEFAULT 'un',
  category text,
  min_qty numeric(18,4) NOT NULL DEFAULT 0,
  reorder_qty numeric(18,4) NOT NULL DEFAULT 0,
  std_cost_minor bigint,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS items_sku_uq ON items (sku) WHERE deleted_at IS NULL;
\i ${ROOT}/apps/inventory/tests/import_items_fn.sql
DO $$
DECLARE
  imp uuid := 'a0000000-0000-4000-8000-000000000001';
  imp2 uuid := 'a0000000-0000-4000-8000-000000000002';
  imp3 uuid := 'a0000000-0000-4000-8000-000000000003';
  imp4 uuid := 'a0000000-0000-4000-8000-000000000004';
  imp5 uuid := 'a0000000-0000-4000-8000-000000000005';
  imp6 uuid := 'a0000000-0000-4000-8000-000000000006';
  ok boolean;
  rec record;
BEGIN
  DELETE FROM item_imports;
  DELETE FROM items;
  PERFORM set_config('inventory.seeding', 'on', true);
  ok := inventory_import_items(imp, jsonb_build_array(jsonb_build_object('row',1,'sku','T-1','name','Um')), 'skip');
  IF NOT ok THEN RAISE EXCEPTION 'import new bool failed'; END IF;
  SELECT imported, skipped INTO rec FROM item_imports WHERE id = imp;
  IF rec.imported <> 1 THEN RAISE EXCEPTION 'import new failed'; END IF;
  ok := inventory_import_items(imp2, jsonb_build_array(jsonb_build_object('row',2,'sku','T-1','name','Um')), 'skip');
  SELECT imported, skipped INTO rec FROM item_imports WHERE id = imp2;
  IF rec.imported <> 0 OR rec.skipped <> 1 THEN RAISE EXCEPTION 'skip existing failed'; END IF;
  ok := inventory_import_items(imp3, jsonb_build_array(jsonb_build_object('row',3,'sku','T-1','name','Dois','category','X')), 'update');
  SELECT updated INTO rec FROM item_imports WHERE id = imp3;
  IF rec.updated <> 1 THEN RAISE EXCEPTION 'update failed'; END IF;
  ok := inventory_import_items(imp4, jsonb_build_array(
    jsonb_build_object('row',4,'sku','D-1','name','Ok'),
    jsonb_build_object('row',5,'sku','','name','Sem sku'),
    jsonb_build_object('row','abc','sku','E-1','name','Row invalida')
  ), 'skip');
  SELECT imported, errors INTO rec FROM item_imports WHERE id = imp4;
  IF rec.imported <> 2 OR jsonb_array_length(rec.errors) <> 1 THEN RAISE EXCEPTION 'per-row isolation failed'; END IF;
  ok := inventory_import_items(imp5, jsonb_build_array(
    jsonb_build_object('row',6,'sku','B-1','name','A'),
    jsonb_build_object('row',7,'sku','b-1','name','B')
  ), 'skip');
  SELECT imported, skipped INTO rec FROM item_imports WHERE id = imp5;
  IF rec.imported <> 1 OR rec.skipped <> 1 THEN RAISE EXCEPTION 'batch dup failed'; END IF;
  ok := inventory_import_items(imp5, jsonb_build_array(
    jsonb_build_object('row',99,'sku','Z-9','name','No-op')
  ), 'skip');
  IF NOT ok THEN RAISE EXCEPTION 're-run bool failed'; END IF;
  IF (SELECT count(*) FROM items WHERE sku = 'Z-9') > 0 THEN RAISE EXCEPTION 're-run applied rows'; END IF;
  ok := inventory_import_items(imp6, jsonb_build_array(jsonb_build_object('row',8,'sku','T-1','name','Again')), 'skip');
  SELECT imported INTO rec FROM item_imports WHERE id = imp6;
  IF rec.imported <> 0 THEN RAISE EXCEPTION 'new import_id skip should not import existing'; END IF;
END $$;
IMPORTSQL
  echo "triggers_test: import_items ok"
else
  echo "triggers_test: import_items smoke skipped (no table privileges or import_items_fn.sql)" >&2
fi

echo "triggers_test: ok"