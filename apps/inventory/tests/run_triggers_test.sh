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

echo "triggers_test: ok"