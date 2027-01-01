# Vendas (Sales / CRM)

Localization: the UI follows the shell locale (`@flutics/sdk`), with English source copy and a Brazilian Portuguese catalog under `src/locales/`; manifest display labels live in `flutics.yaml` under `labels:`.

Flutics CRM: pipeline, quotes, orders, companies (accounts), contacts, and activities. Tenant = workspace (no `company_id`).

Routes: `/` orders, `/pedidos/:id`, `/pipeline` (board), `/pipeline/lista` (list by stage), `/orcamentos`, `/atividades`, `/empresas`, `/empresas/:id`, `/contatos`, `/contatos/:id`, `/produtos`, `/ajustes`. Global search opens with `/`, or ⌘K / Ctrl K when Sales runs standalone; inside the Flutics shell, ⌘K belongs to the shell.

Listas filtradas (contatos, leads, orçamentos, etc.) exportam CSV com separador `;`, BOM UTF-8 e números em pt-BR; no detalhe do orçamento use **Duplicar** para um rascunho com os mesmos itens e **Imprimir / PDF** (`window.print()` com folha de estilo A4); no pedido, **Imprimir / PDF** na mesma folha A4 (itens, cliente e totais).

## Cross-app integration

**Inventory (phase 1, required):** imports in `flutics.yaml`:

- Views: `inventory.items_v1`, `inventory.stock_v1`, `inventory.reservations_v1`, `inventory.line_progress_v1`, `inventory.stock_movements_v1`, `inventory.stock_movements_v2`
- No Inventory actions are imported: reservations travel as events (`sales.reservation_requested.v1` / `inventory.order_reserved.v1`), see `docs/catalog/automations.md`.
- Changing quantity or cancelling a line on a confirmed order recomputes its material needs, sets `reservation_state` to `pending`, and emits `sales.reservation_requested.v1` so Inventory replaces the reservation (same path as confirm and `reserve_order`).

**Billing / Inbox:** Sales does not import them. Both already import Sales, and importing back would make a publish cycle.

## Payment terms and release gates

Named terms (`payment_terms`: list of `{bp, days, from}`, `bp` sums to 10000) set the installments of a quote or order; the account's term is the default. Amounts are floored in minor units and the last installment takes the remainder. Confirming an order freezes the schedule (`sales_orders.payment_schedule`) and emits `sales.order_confirmed.v1`; Billing subscribes and opens one invoice with the same installments (idempotent by `client_ref = order id`).

Settings hold the workspace gates (`production_gate`: none, first_installment, percent, full; `shipping_gate`: none, full); an order can override them (`set_order_gate`, sales-manager). `sales.order_gate_changed.v1` fires on confirm, on each payment total from Billing and on override; Production and Shipping subscribe and block moving held work orders and shipments out of their first stages. A settings change applies to an order at its next such event.

## Agent / MCP

Marketplace installs do not auto-load demo data (`demo_mode` default false). Use `seed_sample_data` from Settings (ops-admin) when you want the Lumina fixture. Loading the sample again after `clear_sample_data` keeps records people created, and demo documents take the next free number when a live one already uses theirs.

Delete actions (agent confirm): `delete_account`, `delete_contact`, `delete_lead`, `delete_opportunity`, `delete_quote`, `delete_product`, `delete_order` (draft only). `clear_all_data` wipes the Sales schema after `confirm=DELETE ALL` (ops-admin).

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

## Import v1 (manifest exports for `app:import`)

Published with `share_with: [app:import]`:

- `upsert_account_v1`, `upsert_contact_v1`, `upsert_product_v1` — cadastros por `external_ref` ou chave alternativa; mapa `sales_external_refs_v1`.
- `upsert_quote_v1`, `upsert_order_v1` — orçamento/pedido por `external_ref` obrigatório, linhas JSON (`lines`, 1–500) com `sku` ou `product_external_ref`; empresa por `account_id` / `account_external_ref` (inclui `merges`); pedido opcionalmente vincula orçamento por `quote_external_ref`. Mapa `sales_document_refs_v1` (`kind` `quote` | `order`). Pedido em rascunho aceita substituição de linhas; status só avança após confirmação.

## Sequences

- Quotes: `OR-{yy}-{0000}`
- Sales orders: `PV-{yy}-{0000}`

## Line stages (derived, never stored)

`Pedido` → `Peças reservadas` → `Em montagem` → `Em estoque` → `Em expedição` → `Entregue`, from query `line_status` + `inventory.line_progress_v1`. Export `line_status_v1` uses sales-local facts only (validator cannot join imports in exports); runtime SQL view `v_line_status_v1` in the tenant schema matches the query when Inventory is installed.
