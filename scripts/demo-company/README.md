> **Dedicated demo workspace only.** This script overwrites the company settings of Sales, Billing and Inventory, and `--clear-sample` deletes the apps' fixture rows. Never point it at a workspace that holds real data.

# Helioforma demo company

Builds a fictional Brazilian maker of artificial tanning equipment (cabines horizontais,
verticais e unidades faciais) with twelve months of seasonal history, only through app actions.

```
node scripts/demo-company/run.mjs --workspace <slug> [--clear-sample] [--record plan.json] [--stop-after N]
node scripts/demo-company/check.mjs --workspace <slug>
node scripts/demo-company/counts.mjs --workspace <slug>
npx vitest run scripts/demo-company/record.test.mjs
```

`--stop-after N` is a test hook: it exits after N successful actions (code 75) so the next run
has to resume a half-built company.

## Record mode (`--record`)

Against a **new throwaway local workspace** (never seeded: settings left by an earlier run end up
in the plan as references a new workspace cannot resolve) with the suite published, record a replayable install plan
for [flutics-cloud](https://github.com/flutics/flutics-cloud) Sample Stack (fixture data only):

```bash
node scripts/demo-company/run.mjs --workspace <slug> --clear-sample \
  --record scripts/demo-company/sample-stack.plan.json
```

`--clear-sample` is required so the plan always starts with the nine clear steps and replay
wipes fixture rows before seeding. The recorder wraps the CLI client: every `flutics action`
and `flutics query` becomes one sequential step `s1`…`sN`.

Plan shape (`version: 1`):

```json
{
  "version": 1,
  "steps": [
    {
      "id": "s12",
      "kind": "action",
      "app": "sales",
      "name": "save_product",
      "args": { "code": "SKU", "inventory_item_id": { "$ref": "s45.rows.2.id" } },
      "idem": true,
      "inbox": false
    }
  ]
}
```

- **Queries** use `"kind": "query"`; their JSON results live only in the recorder’s memory on
  the recording run (paths like `rows.0.id` refer to the stored API response).
- **`$ref`**: any arg string equal to a UUID from an **earlier** step becomes
  `{"$ref":"<stepId>.<dotted.path>"}`.
  An id inside a longer text stays literal: fine for an opaque key (`source_key`), but the replay
  breaks if an app looks the id up, so pass such ids as whole arguments.
- **Deterministic ids** from `uid('helioforma:…')` / `client_ref` stay literal in the plan.
- **`$date` / `$at`**: `YYYY-MM-DD` and `YYYY-MM-DDTHH:MM:SSZ` values relative to today in
  `America/Sao_Paulo` (±900 days) become `{"$date":N}` and `{"$at":N}` (optional `"time":"HH:MM:SS"`;
  default `12:00:00` so bare `{"$at":N}` is unchanged).
- **`$iso`**: ISO-8601 UTC with milliseconds (`…T15:04:05.000Z`) becomes `{"$iso":D}` where
  `D` is milliseconds from the recording start (replay-now + `D`). For inbox snooze times and
  similar fields within ±900 days of the recording run.
- **`$ms`**: 13-digit epoch milliseconds become `{"$ms":D}` with the same replay offset (Meta
  webhook `timestamp` fields in intake payloads).
- **`$fmt`**: strings containing `PV-<yy>-` for the recording year (UTC) become
  `{"$fmt":"PV-{yy}-…"}`; only that segment is templated, the rest of the string stays literal.
  `{yy}` is the two-digit UTC year at replay (`billing.invoices_list` `q`, shipping order refs,
  titles, etc.). Strings that would need two different substitution kinds at once stay literal
  and must be listed in the PR when that happens.
- **`$find`**: instead of positional `rows.N.id` for `inventory.drafts_list`, use
  `{"$find":{"from":"sNNN.rows","where":{"supplier_id":…},"get":"id"}}` (first matching row;
  one draft per supplier in the recorded result).
- **`idem`**: `true` when the script passed `{ idem: true }`.
- **`inbox`**: `true` for every Inbox app step (including `clear_demo` and the intake seed).

Replay is strictly sequential; branches taken from query results on the recording run are baked
into the step list. Re-record after changing `run.mjs` or fixture data, or when an action the plan
calls gets stricter. The plan needs Inventory 0.5.48 or later (`mark_purchase_draft_ordered`).
flutics-cloud embeds the same plan without the marketing, legal and people steps.

### Known limits (recorded plans)

- Supplier bill **labels** still embed the calendar month/year from when the plan was recorded
  (cosmetic only; amounts and dates use `$date`).
- Replay assumes the target cell was cleared by the nine leading clear steps so fixture rows do
  not skew query ordering or draft lists.

The driver uses `FLUTICS_CLI` (default `flutics`), the existing CLI session and
`FLUTICS_TOKEN`. If the short-lived password session expires and `FLUTICS_URL`,
`FLUTICS_EMAIL` and `FLUTICS_PASSWORD_FILE` are set, it logs in again with the password on
stdin and retries. Never put credentials in this folder.

## What it creates

- 2 warehouses, a WIP area and 41 SKUs: 8 make-to-order machines with BOMs, 23 components
  or packaging items, and 10 resale or service items. Costs are realistic: machines explode to
  a BOM cost that leaves a 31–44% gross margin, resold goods 38%.
- 8 suppliers with supplier items, prices, lead times and preferred suppliers; purchase
  drafts in draft/approved/partially received/received/cancelled states.
- 30 companies and 60 contacts, 8 leads and 72 activities (commercial follow-ups plus
  technical service visits that are done, due soon or overdue). About 55 opportunities across
  every pipeline stage (12 open, 5 lost with a reason) and 50 quotes in draft/sent/accepted/
  declined/expired states: every equipment order past draft has an accepted quote linked to a
  won opportunity, with matching values.
- 73 orders over about 13 months of confirmations with seasonality (peak before and during the
  summer, trough in autumn): draft, cancelled, confirmed, in fulfillment, shipped, delivered and
  closed; down payments/installments, payment gates, recurring lamp and parts reorders, work
  orders, shipments, invoices with Pix and boleto payments, a few overdue and partly paid.
- 84 supplier bills: eight months of rent, energy, payroll, media, freight, materials and taxes,
  so the Resultado screen shows revenue and expenses for each of its six months.
- 6 campaigns with one metric row per channel per day for 365 days, seasonal; campaign spend
  and leads are the sum of those rows.
- 14 Inbox conversations (Instagram DMs) fed through the Meta intake action with real
  timestamps: unanswered and breached, replied, internal notes, snoozed, closed, linked to Sales.
  The unsigned intake is switched on only while the script posts them.
- 15 staff, time off, candidates, legal contracts with obligations and two matters.
- Every Command Center area checked by `check.mjs` (sales, billing, purchasing, inventory,
  production, shipping) has active, overdue and due-soon items, and
  `order_pipeline` has orders at every stage.

## Idempotency

Creates use a UUID derived from a stable key (`id` or `client_ref`), never from a date.
Actions without an id are looked up by their natural key (SKU, e-mail, title, document,
person + kind) before writing. Transitions read the current state first. A rerun on the
same day, after a crash midway or on a later day adds no duplicate rows. Daily metrics are
keyed by calendar day and channel, so a later day only appends the new day.

## `--clear-sample`

Calls the built-in sample clear action of all nine apps: shipping, production, sales,
inventory, billing, marketing, legal, people and inbox. Each clear removes only its fixture rows
(fixture ids / fixture client refs); rows people or this demo created are left alone. It
also sets `demo_mode=false` so the apps do not reseed. Without the flag the script deletes
nothing.

The clear actions live in the apps and require `ops-admin`. Sales/inventory/billing use their
existing `clear_sample_data` / `clear_sample`; the other five gained `clear_sample_data`.

## Required groups

Run as a member of `ops-admin` plus the functional groups because some actions declare a
narrower `require`. On a fresh local server the `DEMO=1` mode of `scripts/fresh-install.sh`
seeds every group referenced by the manifests (`ops-admin`, `sales`, `sales-manager`,
`finance`, `purchasing`, `purchasing-lead`, `warehouse`, `production`, `shipping`,
`marketing`, `legal`, `people` and the read-only groups).

## Known limit: timestamps

Technical `created_at` values are stamped when the action runs. The six-month story lives
in business dates: quote date, order promised and confirmation dates, work-order
planned/actual dates, shipment dispatch/delivery dates, invoice issue and paid dates,
contract/obligation due dates, campaign and work-order due dates and purchase forecasts.
The actions accept these dates (`confirm_order.confirmed_at`, `dispatch_shipment.shipped_at`,
`mark_line_delivered_v1.delivered_on`, `set_invoice_dates`, `set_installment_due`, `start_work_order.started_on`,
`complete_work_order.completed_on`), so the demo timeline is historical and monotonic.

Note: the Inbox step turns the unsigned Meta intake on for the demo channel and off again, and saves Inbox settings with an empty app secret and verify token. Do not run it on a workspace that has a real Meta webhook configured.
