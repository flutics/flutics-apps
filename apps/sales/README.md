# Vendas (Sales / CRM)

Flutics CRM: pipeline, quotes, orders, companies (accounts), contacts, and activities. Tenant = workspace (no `company_id`).

Routes: `/` orders, `/pedidos/:id`, `/pipeline` (board), `/pipeline/lista` (list by stage), `/orcamentos`, `/atividades`, `/empresas`, `/empresas/:id`, `/contatos`, `/contatos/:id`, `/produtos`, `/ajustes`. Global search opens with `/`, or ⌘K / Ctrl K when Sales runs standalone; inside the Flutics shell, ⌘K belongs to the shell.

## Cross-app integration

**Inventory (phase 1, required):** imports in `flutics.yaml`:

- Views: `inventory.items_v1`, `inventory.stock_v1`, `inventory.reservations_v1`, `inventory.line_progress_v1`, `inventory.stock_movements_v1`
- Actions: `inventory.reserve_for_order_v1`, `inventory.release_order_v1`

**Billing / Inbox:** Sales does not import them. Both already import Sales, and importing back would make a publish cycle.

## Local checks

Shared UI is vendored from `packages/ui` into `src/flutics-ui` (see `scripts/sync-ui.sh`). Import with relative paths, e.g. `from '../components/ui'`.

From the repo root:

```bash
/tmp/flutics validate apps/sales
npm run typecheck
./scripts/sync-ui.sh --check sales
```

From `apps/sales`:

```bash
npm ci
npm test
npm run test:screenshots
```

Screenshots come from a Vite harness with a mocked `@flutics/sdk` (`tests/harness/mock-sdk.tsx`, fixtures in `tests/fixtures/sampleData.ts`):

- `~/screenshots/sales/placeholder/{populated,empty,loading,error}/{desktop|mobile}-{light|dark}-<screen>.png`: step-2 CRM approval set (`tests/placeholder.spec.ts`). Add `?state=empty|loading|error` to the harness URL to see a state; the clock is frozen at 26/11/2026 15:00 (São Paulo).
- `~/screenshots/sales/*.png`: order and item-status views (`tests/screenshots.spec.ts`).
- Screenshots are not committed. They are written to `~/screenshots/<app>/` (override with `SHOTS_DIR`); attach the ones a pull request needs to its description.

Screenshot fixtures predate the live wiring; verify behaviour against a published app, not the harness.

## Sequences

- Quotes: `OR-{yy}-{0000}`
- Sales orders: `PV-{yy}-{0000}`

## Line stages (derived, never stored)

`Pedido` → `Peças reservadas` → `Em montagem` → `Em estoque` → `Em expedição` → `Entregue`, from query `line_status` + `inventory.line_progress_v1`. Export `line_status_v1` uses sales-local facts only (validator cannot join imports in exports); runtime SQL view `v_line_status_v1` in the tenant schema matches the query when Inventory is installed.