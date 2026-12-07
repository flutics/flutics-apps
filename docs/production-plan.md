# Production (work orders): gaps and backend plan

The screens live in Sales (`apps/sales/src/pages/production/`, nav group "Produção") and run on demo data. Nothing here is wired to a backend. The existing `apps/production` app (stations, downtime, a simpler `work_orders` table with stages and a progress number) is untouched; this plan says how the two merge.

## What the demo screens cover

| Screen | Route | Shows |
| --- | --- | --- |
| Ordens de produção | `/producao` | Board by status or list, filters (text, product, late only), late flag |
| Work order detail | `/producao/ordens/:id` | Status steps with dates, cost and cost per unit, margin against the order line, materials (reserved and consumed), labor, machine and overhead, planned vs actual dates |
| Capacidade | `/producao/capacidade` | Planned hours per week per step against weekly capacity |
| Order overview link | `/acompanhamento/:id` | Each make line links to its work order; the "Em produção" stage reads `lineProduction()` |

Status flow: planned, released, in production, QC, done. A work order is done when `produced_qty` is booked and QC passed; only then does the overview stage pass.

## Gaps (demo versus real)

1. No writes: no create, release, issue materials, log hours, complete.
2. Capacity spreads planned hours evenly over calendar days; no shop calendar, shifts, holidays or per-machine capacity.
3. Planned hours come from a per-product routing that does not exist yet.
4. Cost is actual-to-date only. No standard cost, no variance against it, no WIP valuation.
5. Scrap, rework and by-products are not modelled. Demo consumption includes a flat 2% loss.
6. Partial completion and splitting an order line across several work orders: the demo has exactly one work order per make line.
7. Reserved materials that are short are not flagged on the work order.
8. Labor "person" is a role label in the demo. The real model needs a people reference and a privacy decision (see below).
9. Make-to-stock work orders exist in the demo only as a null order line.

## Tables (Production app, additive)

Money is bigint minor units, as elsewhere in the hub.

- `routings` (product_code, step, resource_id, hours_per_unit, position): planned hours per unit per step.
- `resources` (id, name, kind machine or labor_pool, weekly_hours, hourly_rate_minor, overhead_rate_minor).
- `work_orders` (id, number, order_id, order_line_id nullable, product_code, qty, produced_qty, status, planned_start, planned_end, actual_start, actual_end, released_at, qc_at, created_at, client_ref). Unique on `order_line_id` where not deleted for the first version. This extends the existing table; the old `stage` text maps to `status`: planejada = planned, separacao = released, producao = in_production, inspecao = qc, concluida = done.
- `work_order_materials` (work_order_id, item_id, reserved_qty, consumed_qty, unit_cost_minor snapshot). Reserved and consumed are read from Inventory, not typed; the unit cost is copied from the issue movement.
- `work_order_labor` (work_order_id, step, person_ref, work_date, hours, rate_minor snapshot).
- `work_order_machine` (work_order_id, resource_id, kind machine or overhead, hours, rate_minor snapshot).
- `work_order_events` (already exists): status changes and who made them.

Cost is derived, never stored as an editable number: materials consumed + labor + machine/overhead, divided by `produced_qty`. At completion the result is frozen as a snapshot on the work order (`cost_total_minor`, `unit_cost_minor`) so later rate changes do not rewrite history.

## Events

From Sales (order events already exist in PR 35):
- `order.confirmed` for a line with `make_policy = make`: create a planned work order for the line (idempotent on `order_line_id`).
- `order.revised` or `order.cancelled`: block or cancel work orders that are not started; flag started ones for a person to decide.

From Inventory:
- `stock.reserved` and `stock.short` per work order reference: update `reserved_qty`, show the shortage. A work order cannot be released while a material is short unless the user overrides.
- `stock.issued` (movement kind `issue` with a work order reference): update `consumed_qty` and `unit_cost_minor`.

Emitted by Production:
- `workorder.released`: Inventory reserves the BOM.
- `workorder.completed`: Inventory receives the finished product at the snapshot unit cost (this sets `items.std_cost_minor` by moving average, as receipts already do in Inventory); Sales sets the line's `finished_qty` and `finished_at`, which is what the overview's "Em produção" stage reads; Shipping can plan the shipment.
- `workorder.cost_posted`: carries the cost split below.

All of this needs the live cell on core 1.8.12 or later for `subscribes:` (see PR 35). Until then the screen calls actions directly.

## Labor and overhead into `semantic.cost_rules`

Assumption to confirm: I could not find a definition of `semantic.cost_rules` in this repo or in the core checkout available here, so the shape below is a proposal, not a description of the existing table. Before building, read core's definition and adapt.

Intent: the semantic layer should price a unit of product from rules, not from hand-keyed numbers.

- Labor: each `resources` row of kind labor_pool carries an hourly rate. A cost rule per step says "cost = hours x rate", where hours come from `work_order_labor` actuals (or `routings` when estimating a quote).
- Machine: same, with the machine rate.
- Overhead: a rule allocates indirect cost on a base, in the demo 17.00 per labor hour. The base (labor hours, machine hours or material cost) and the rate are rule data, changed by finance, with a valid-from date.
- Materials: not a rule; read from inventory's moving-average cost at issue.

Flow: the finance owner maintains rates and overhead rules in core; `workorder.cost_posted` carries the actuals; the semantic layer computes cost per unit per product and exposes it so Sales (line cost snapshot, margin in the overview) and Billing (revenue by product) read one number. Quotes use routing hours times the same rates for an estimate, and the completed work orders become the check on that estimate.

## Open decisions

- Where the screens end up: this PR puts them in Sales next to the overview; the Production app is the natural owner once its shell matches the hub look.
- Labor `person_ref`: individual names and hourly rates are personal data. Prefer role pools in the first version, and keep rates visible only to finance and the production manager.
- Shop calendar and shifts for capacity.
- Whether QC can send a work order back to in production (the demo flow only moves forward).
