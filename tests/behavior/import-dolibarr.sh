#!/usr/bin/env bash
# Behavior: Dolibarr CSV import engine against a live workspace (import + sales + billing + inventory published).
source "$(dirname "$0")/lib.sh"
T=$(date +%s%N | tail -c 9)
SCRIPT="$(dirname "$0")/import-dolibarr.mjs"
if ! node --experimental-strip-types "$SCRIPT" "$T"; then
  echo "FAIL: import-dolibarr.mjs"
  exit 1
fi
finish