# Dolibarr → Flutics import (e2e harness)

End-to-end proof against **Dolibarr 24.x** (REST + SQL export) and a local **Flutics v1.12.0** stack with the Business Suite apps published.

## Prerequisites

- Docker (Dolibarr image `dolibarr/dolibarr:latest`)
- Host MariaDB (this harness starts `mariadbd` on `0.0.0.0:3306` if needed)
- Flutics **v1.12.0** checkout at `$CORE_DIR` (default `$HOME/flutics`) with `web/dist` built
- Go, Postgres 16 client/server, Node 20+, `jq`, `sudo`

## Quick run

```bash
chmod +x *.sh
./run-e2e.sh
```

`run-e2e.sh` starts Dolibarr, seeds fictional data via the REST API, writes CSVs under `generated-export/` (gitignored), bootstraps Flutics if `FLUTICS_URL` is unset, then runs dry-run stats + import + idempotent re-import via `run-import.mjs`.

## Steps (manual)

1. `./start-dolibarr.sh` — host MariaDB + Dolibarr on http://127.0.0.1/ (API key in `.dolibarr-api-key`)
2. `node seed.mjs` — fictional customers, contacts, products, commercial docs (`seed-manifest.json`)
3. `node export-csv.mjs` — semicolon CSVs matching [Import app templates](https://github.com/flutics/flutics-site/blob/main/src/docs/pages/DolibarrMigrationPage.tsx)
4. `./bootstrap-flutics.sh` — throwaway Postgres + publish apps (two-phase: strip `subscribes:` then republish full manifests; see core note below)
5. `node --experimental-strip-types run-import.mjs` — import; `run-import.mjs --dry-run` for preview only

Environment: `FLUTICS_CLI`, `FLUTICS_URL`, `FLUTICS_PASSWORD_FILE`, `FLUTICS_WORKSPACE` (default `acme-ops`).

## Notes

- **Docker networking**: On some VMs, bridge networks cannot reach MariaDB; this harness uses **host MariaDB** + Dolibarr `network_mode: host`.
- **Opening stock**: Export clears warehouse codes so Flutics uses the workspace default location (Dolibarr `WH-*` refs are not auto-created in Inventory).
- **Supplier bills** in seed are often Dolibarr drafts (`Rascunho`); the import app correctly rejects drafts — validate bills in seed or accept 0 imported supplier bills until seed validates them.
- **Quotes/orders export**: SQL export requires line products linked in `llx_propaldet` / `llx_commandedet`; if API lines omit `fk_product`, those CSVs may be empty (documented limitation).

## Core issue (not fixed here)

Flutics **v1.12.0** deadlocks empty-workspace publish: `inventory` subscribes to `sales.product_needs_item.v1` while `sales` imports `inventory.*` exports. `bootstrap-flutics.sh` works around this by publishing stripped manifests first. Suggested core fix: defer subscribe validation until emitter exists or allow a publish “bootstrap” flag.