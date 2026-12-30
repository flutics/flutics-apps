#!/usr/bin/env bash
# Full Dolibarr → Flutics import e2e (CLI only). See README.md.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

bash "$ROOT/start-dolibarr.sh"
export DOLI_SEED_RUN="$(date +%s | tail -c 6)"
export DOLI_SEED_RUN
node "$ROOT/seed.mjs"
node "$ROOT/export-csv.mjs"

export FLUTICS_E2E_RESET_DB=1
unset FLUTICS_URL FLUTICS_CLI FLUTICS_PASSWORD_FILE
# shellcheck source=/dev/null
eval "$(bash "$ROOT/bootstrap-flutics.sh" | sed -n 's/^bootstrap-flutics ok //p')"
export FLUTICS_CLI FLUTICS_URL FLUTICS_PASSWORD_FILE
export FLUTICS_EMAIL="${FLUTICS_EMAIL:-admin@acme.test}"
export FLUTICS_WORKSPACE="${FLUTICS_WORKSPACE:-acme-ops}"
export HOME="${FLUTICS_E2E_HOME:-/tmp/flutics-e2e/home}"

"$FLUTICS_CLI" login --url "$FLUTICS_URL" --email "$FLUTICS_EMAIL" --password-stdin <"$FLUTICS_PASSWORD_FILE" >/dev/null
node --experimental-strip-types "$ROOT/run-import.mjs"
node --experimental-strip-types "$ROOT/verify.mjs"
echo "run-e2e: ok"