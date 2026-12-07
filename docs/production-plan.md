# Production work orders

Work orders live in the Production app (`apps/production`). The Sales app shows them (nav group "Produção", `apps/sales/src/pages/production/`) through exports and calls Production's actions through imports. Sales order lines link to their work order, and the order overview's "Em produção" stage reads it.

## What exists

| Piece | Where |
| --- | --- |
| Work order with number `OP-YY-NNNN`, stage, dates, frozen cost | `production.work_orders` (extended) |
| Machine and labor resources with rates | `production.resources` (seeded: cut, assembly, paint, qc) |
| Hours per work order, rates snapshotted when logged | `production.work_order_time` |
| Stage actions | `release_work_order`, `start_work_order`, `report_output`, `send_to_qc`, `complete_work_order`, `cancel_work_order`, `log_time`, `create_for_line_v1` |
| Material view | `work_order_materials` query, from Inventory `stock_movements_v2` |
| Cost view | `work_order_cost` query |
| Overview stage | `sales.order_overview` columns `needs_production`, `produced`, `produced_at`, `work_order_*` |

Stage mapping (old text stage to status): planejada = planned, separacao = released, producao = in production, inspecao = QC, concluida = done, cancelada = cancelled. Stages only move forward; dragging a work order that has a sales line to "concluida" is refused, because completion must go through `complete_work_order`.

## How it works

- **Create**: a "Criar ordem" button on a confirmed `make` line calls `production.create_for_line_v1`. One open work order per line (unique index where not cancelled); cancel and recreate is allowed.
- **Materials**: the warehouse posts `assembly_consume` movements in Inventory against the work order. Reserved and consumed quantities are read, never typed. An inventory trigger defaults the movement's unit cost to the item's `std_cost_minor`.
- **Time**: `log_time` stores hours with the resource's labor or machine rate and overhead rate copied at that moment, so later rate changes do not rewrite history.
- **Cost**: materials consumed + hours × rate (labor and machine) + hours × overhead rate. Unit cost = total / produced quantity. The total is frozen by a trigger when the order becomes `concluida`.
- **Completion**: `complete_work_order` takes the `materials_cost_minor` the screen displayed and an assertion compares it with the movements. If stock moved in between it fails with `COST_CHANGED` and the user sees the new number before confirming.
- **Overview**: a line passes "Em produção" when it needs no production, its work order is done, or it already shipped. The stage is dated by `produced_at`.

## Access changes made for this

Exports run under the caller's row-level security, so consumers need select on the exporter's tables:

- Production `work_orders`: `sales` and `sales-manager` can read. This includes the cost snapshot and amounts. Creating or moving work orders still needs the production group.
- Inventory `stock_movements`, `items`, `reservations`: `production` can read.
- Billing `payments`: `sales` and `sales-manager` no longer read raw payments. They read a derived `order_payment_state` (paid amount, date, count per order) into Sales' own `order_payments` (Billing emits `billing.order_payment_changed.v1` and Sales subscribes), with the same columns as before.
- Inventory has a new `stock_movements_v2` export (adds `unit_cost_minor`); v1 is unchanged. Changing an export's columns is destructive, so a new version was required.

## Cost and `semantic.cost_rules`

Core's `semantic.cost_rules` exists on core main, but the live server may not run it yet, so this does not depend on it. Cost is computed inside Production from the tables above. When the live server has it, the rates in `resources` and the overhead rate become cost rules, and `work_order_cost` can be replaced by a rule evaluation without touching the screens, because they only read the `production_cost` query.

## Gaps

1. No routings, so no planned hours: the capacity screen shows logged hours against weekly capacity, not load that is coming.
2. Work orders are created by a button, not automatically on `order.confirmed` (needs core 1.8.12 `subscribes`).
3. Finished goods are not received into Inventory automatically on completion; the warehouse posts the output.
4. Sales-only users can see work orders but not create or move them.
5. No scrap cost, rework, by-products, partial completion, split across several work orders, or standard-cost variance.
6. Labor is by resource pool, not by person. Names and individual rates are personal data; keep it that way unless there is a decision on access.
7. No shop calendar, shifts or holidays.
8. QC cannot send a work order back to production.
