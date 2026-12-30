# Dolibarr → Flutics import (e2e harness)

End-to-end proof against **Dolibarr 24.x** (REST + SQL export) and a local **Flutics v1.12.0** stack with the Business Suite apps published.

## Prerequisites

- Docker (Dolibarr image `dolibarr/dolibarr:latest`)
- Host MariaDB (this harness starts `mariadbd` on `0.0.0.0:3306` if needed)
- Flutics **v1.12.0** checkout at `$CORE_DIR` (default `/home/ubuntu/flutics`) with `web/dist` built
- Go, Postgres 16 client/server, Node 20+, `jq`, `sudo`

## Quick run

```bash
chmod +x *.sh
./run-e2e.sh
```

`run-e2e.sh` starts Dolibarr, seeds fictional data via the REST API, exports CSVs under `generated-export/` (gitignored), **resets** a throwaway Flutics Postgres workspace, then runs import → `verify.mjs` (counts + samples) → idempotent re-import via `run-import.mjs`.

## Steps (manual)

1. `./start-dolibarr.sh` — host MariaDB + Dolibarr on http://127.0.0.1/ (API key in `.dolibarr-api-key`)
2. `node seed.mjs` — fictional data with `fk_product` lines, payments, credit notes linked to source invoices, multi-warehouse stock, validated supplier bills (`seed-manifest.json`)
3. `node export-csv.mjs` — semicolon CSVs matching Import app templates (`counts.json`), including `locations.csv`, `creditNotes.csv`, and warehouse codes on stock rows
4. `./bootstrap-flutics.sh` — pristine Postgres + publish apps (two-phase subscribe bootstrap); creates default location `MAIN` for rows with empty warehouse
5. `node --experimental-strip-types run-import.mjs` — import + idempotency pass
6. `node --experimental-strip-types verify.mjs` — source vs imported counts and field samples

Environment: `FLUTICS_CLI`, `FLUTICS_URL`, `FLUTICS_PASSWORD_FILE`, `FLUTICS_WORKSPACE` (default `acme-ops`). Do not export a stale `FLUTICS_URL` into the shell before `run-e2e.sh` (bootstrap prints fresh ports).

## Notes

- **Docker networking**: On some VMs, bridge networks cannot reach MariaDB; this harness uses **host MariaDB** + Dolibarr `network_mode: host`.
- **Empty warehouse on stock rows**: `bootstrap-flutics.sh` sets `settings.default_location_id` to `MAIN` when `Armazém` is blank in the export.
- **Installments**: Dolibarr payment schedules are not mapped to billing installments in CSV; multiple payments on one invoice import as separate `payments` rows (see `verify.mjs` partial-balance sample).
- **Credit notes**: Import treats credit notes as immutable — a second import with the same `external_ref` is a no-op (counted as skipped in the Import app, not updated). CSV export includes `ID fatura` (Dolibarr rowid of the source invoice) for resolver parity with payments.
- **Seed run filter**: `DOLI_SEED_RUN` prefixes codes (`E2E{RUN}-…`) so export SQL only includes the current run.

## Core issue (not fixed here)

Flutics **v1.12.0** deadlocks empty-workspace publish: `inventory` subscribes to `sales.product_needs_item.v1` while `sales` imports `inventory.*` exports. `bootstrap-flutics.sh` works around this by publishing stripped manifests first. Suggested core fix: defer subscribe validation until emitter exists or allow a publish “bootstrap” flag.