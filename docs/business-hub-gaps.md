# Business hub: CRM and ERP gap list

Audit of `apps/` against what a small business expects from a full CRM and ERP, ranked by sales value (how much the gap costs us in a demo or a first sale). Status of each area is read from the manifests and pages in this repo, not from the roadmap.

## What the suite already covers

| Area | Where | State |
| --- | --- | --- |
| Companies, contacts, activities | Sales | Lists, detail pages, activity log with due dates and an overdue tab |
| Pipeline | Sales | Six stages, board and list, value and probability per deal, open and weighted totals, conversion, CSV export |
| Quotes and sales orders | Sales | Quote lines, send, accept, decline; order confirm, revise, cancel, delivery |
| Products and BOM | Sales | Catalog with status and bill of materials |
| Stock, locations, lots, alerts | Inventory | Movements, reservations, low-stock alerts, assembly queue |
| Purchasing | Inventory | Replenishment drafts, approve, send, receive per line; suppliers and their items |
| Invoices, installments, payments, receivables | Billing | Invoice from order, payments, reversal, void, aging |
| Cross-department view | Command Center | Health per area, order pipeline, rules |
| Order-to-cash events | PR 35 | Sales, production, shipping, billing and inventory react to each other |

## Gaps, most valuable first

| # | Gap | Area | Why it sells | Plan |
| --- | --- | --- | --- | --- |
| 1 | Sales reports over time: forecast by close month, revenue by month, win rate by owner and source, quote conversion | CRM | Every buyer asks "what will we close this quarter". The Pipeline shows open value, weighted value, month won and conversion, but nothing over time or by owner. | Done: Reports page (`reports_forecast`, `reports_by_owner`, `reports_by_source`, `reports_funnel`, `reports_revenue`; `tests/behavior/sales-reports.sh`) |
| 2 | Leads: a lead record that is captured, qualified and converted into company, contact and deal | CRM | A deal can start at the `lead` stage, but it needs a company first. There is no lead record for a web form or a campaign to feed, and Marketing only counts leads per campaign. | Done: Leads page (`tests/behavior/sales-leads.sh`) |
| 3 | Accounts payable: supplier bills, due dates, payment run | ERP | Billing only covers receivables. A finance buyer needs both sides of cash. | Done: Contas a pagar (`tests/behavior/billing-payables.sh`) |
| 4 | Printable quote | CRM | The customer receives a document, not a screen. Quote detail has no print view. | Done (PR 58) |
| 5 | Late deliveries on purchase orders | ERP | Minutas already lists open orders with received quantity and expected date, but nothing marks an order as late. | Done (PR 55) |
| 6 | Count sheet: count many items in one session | ERP | One item at a time can be counted in Movimentar; a warehouse counts a shelf. | Done: Contagem page, `post_count_sheet` (`tests/behavior/inventory-count-sheet.sh`). Limits: a count below the reserved quantity is refused; lot balances are counted per lot (PR A) |
| 7 | Product categories and price lists | ERP | Catalog is flat; distributors expect tiered prices. | Done: `product_categories`, `price_lists`, `price_list_items`, `accounts.price_list_id` (`tests/behavior/sales-price-list.sh`). One currency per list (BRL); no per-quantity tiers. |
| 8 | Contacts CSV import, Sales exports for companies and contacts, duplicate merge | CRM | Companies already import from CSV. Sales exports only Pipeline and Orders (Inventory and Billing have more). | Done: export (PR 60); contacts and companies import and duplicate merge (C7) |
| 9 | Activity calendar and reminders | CRM | Activities have tabs including overdue, but no calendar or reminder. | Done: calendar (C8); reminders via the weekday schedule `crm_reminders` (`send_reminders`, `reminders` table, panel on Activities; `tests/behavior/sales-reminders-commission.sh`). Needs core 1.9+. |
| 10 | Cash flow and simple income statement | ERP | Builds on payables (3). | Done: Fluxo de caixa page, `cash_flow` (`tests/behavior/billing-cash-flow.sh`). Cash basis, BRL only; needs finance, viewer or ops-admin (a sales manager sees zeros for received and paid). Accrual view: page Resultado (`income_statement`, toggle Competência/Caixa; `tests/behavior/billing-income-statement.sh`). Revenue at invoice issue minus credit notes; expense in the bill's issue month (`bills.issued_on`: today by default, editable on the new-bill form and in `save_bill`; older bills took their creation day; a bill opened from a receipt takes the receipt's day). BRL only, six months. Test: `tests/behavior/billing-income-statement.sh` |
| 11 | Cross-app deep links and one search | Hub | The SDK cannot open another app, so each app is an island inside the shell. Needs a core SDK API. | Done (core 1.9.0): sales, billing, inventory, inbox, production and shipping declare `links:` and a `search_all` query (10 rows, RLS as the caller); detail pages open other apps' records with `openRecordTab` (`recordHref`). Leads search to `/leads/{id}` (opens the list); Inbox message bodies are searchable (conversation rows, deduped). Shipping drawer follows later `/shipments/{id}` path changes; sales order detail resets state when the order id changes. `tests/behavior/cross-app-search.sh` |
| 12 | Payment links (Pix, boleto) and tax invoices | ERP | Large integrations; out of scope for the first sale. | Later |
| 13 | Sales targets and commissions | CRM | Nice for managers; not a blocker. | Targets done (`sales_targets`, panel on Reports; `tests/behavior/sales-targets.sh`). Commissions done: one rate per rep (`commission_rates`, basis points) on paid order totals of the month, beside the targets on Reports; reps see only their own, managers all (`tests/behavior/sales-reminders-commission.sh`). No tiers or per-product rates. |

## Plan for this round (rows 6, 10, 13 and the Inbox leftover of D9; all done)

Chosen for daily use by a company: a warehouse counts shelves, the owner reads cash by month, a sales manager sets a target. Each is one query or action plus one page in an existing app; tight RLS; one behavior test each. Not chosen: row 7 (price lists change the quote pricing path, too large for one review), rows 9 reminders and 11 (core), row 12 (integrations).

- **Row 6, count sheet (Inventory).** `count_sheets` request table (`warehouse`, `ops-admin` insert only; no update or delete) with a security definer trigger that posts one `count` movement per line that differs from the stock now (a counted 0 posts an `issue`, so reserved stock still refuses it), all in one transaction, so a bad line posts nothing. Needs a reason, like a single count. Action `post_count_sheet` (idempotent by `client_ref`); queries `count_sheet_lines` (items with the balance at a location) and `count_sheets_recent`. Page Contagem, a table with an input per item.
- **Row 10, cash flow (Billing).** Query `cash_flow` by month: expected in (open installments by due month, net of payments and credit), expected out (open bills by due month, approved or under threshold only is not needed: all open), received and paid in the month, running balance. Page Fluxo de caixa with a simple income statement per month (received, paid, result). Read only; visible to `finance` and `ops-admin` through the tables' existing RLS.
- **Row 13, targets (Sales).** `sales_targets` (owner, month, amount; unique per owner and month) saved by `sales-manager` only; the query `target_attainment` compares the target to the value of deals won in the month by owner. Shown as a panel on Reports. Commissions stay out: no rate is defined in the product yet.
- **D9 leftover (Inbox).** `snooze_conversation` and `close_conversation` bind an optional `client_ref`; give it a default so API callers work and drop the allow-list entries in `test_ui_wiring.py`.

## Plan for PR A: leftover limits (all done)

Four limits the earlier audits left open. Each is one change in an existing app, no new screen except a button and a column flag.

- **Exact duplicates from the API (C11).** `save_account` / `save_contact` stay `merge_data`. A before-insert/update trigger refuses an exact duplicate (company: same tax id or same name ignoring the legal suffix; contact: same e-mail) unless the call carries `allow_duplicate: true` (a column that the trigger resets, never stored). The screens already warn while typing, so they send it. The seed, lead conversion, the CSV import and `create_contact_v1` already matched on their own and bypass the check. `tests/behavior/sales-crm-exact-duplicate.sh`.
- **Reversing a receipt and its payable (E12).** Inventory exports `receipt_reversals_v1`; Billing's `bill_receipts` cancels the still-open bill of a reversed receipt and opens none for a receipt reversed before it was billed. A bill already paid stays paid and shows "Recebimento estornado" so finance recovers the money. The reversal itself is not blocked: Inventory cannot see Billing (imports run one way), so a paid payable is flagged on the next pull instead. `tests/behavior/billing-receipt-reversal.sh`.
- **Count sheet and lots (row 6).** `count_sheet_lines` returns one row per lot with stock; a line may carry `lot_key` (the lot code) and posts the count or issue against that lot. An unknown lot refuses the whole sheet. Lots are created with `save_lot` (optional `expires_on`); receipts, movements and PO receiving accept an optional `lot_id`. `tests/behavior/inventory-count-sheet.sh`, `tests/behavior/inventory-lots.sh`.
- **Revising a sent quote (C9).** `revise_quote` (idempotent by the caller's new id) copies a sent quote and its lines into a draft numbered `<number>-R2`, `-R3` and so on, and marks the sent one `revised` (kept, cannot be accepted or revised again). Quote detail links both ways; the funnel does not count revised quotes. `tests/behavior/sales-crm-quote-revision.sh`.

## Plan for PR B: categories and price lists (row 7, done)

- **Categories.** `product_categories` (unique name, case-insensitive) and `products.category_id`; `save_category`, `categories_list`, a category filter and column on Products, and a Categorias dialog there. The free-text `family` stays as it was.
- **Price lists.** `price_lists` (active or archived), `price_list_items` (one price per product per list) and `accounts.price_list_id`. `sales_unit_price(account, product)` returns the list's price, else the product's list price. Pages: Tabelas de preços (list) and its detail with the prices.
- **Quote time (the one pricing-path change).** A new quote line saved with price 0 or none takes `sales_unit_price` for the quote's company; an explicit price is kept, an edit never reprices, a revised quote copies prices untouched (`sales.keep_price`), and to give an item away use a 100% discount. The line form calls `product_price` on product pick and leaves the price editable. Order lines are not touched: they copy the quote's prices.
- **Not done.** Per-quantity tiers, per-category percentages and currencies other than BRL.

## Plan for PR C: schedules (rows 9, 13, line_facts)

Minimum core: **1.9**, the first release with `schedules:` (older servers reject the manifest with 422, so Sales needs 1.9 to publish). The tests build core from its `main`, which already has it, so no pin changed.

- **Reminders (row 9).** Schedule `crm_reminders` (weekdays 10:00 UTC, 07:00 in Brasília) runs `send_reminders` as the `sales` group. `sales_send_reminders` writes one `reminders` row per item and day (unique on kind, item, day, so a rerun adds nothing): activities due today or overdue, and sent quotes that expire within `window_days` (3). Rows are readable only by their owner; the Activities page shows the unread ones with a button that clears them (`read_reminders`). Reminders live in Sales: there is no platform notification channel, and Inbox is imported after Sales, so Sales cannot call it.
- **line_facts (Reports).** Schedule `refresh_line_facts` (`every: 30m`, group `finance`) replaces the Atualizar button, and the three cost rules got `schedule: hourly` so the allocation follows. The `refresh_line_facts` action stays for tests and agents.
- **Commissions (row 13).** `commission_rates` (one per person, 0 to 100%, set by the sales manager) and `commission_month`: the rate times the month's paid orders (subtotal minus discount, by paid date in Brasília time).
- **Limits.** A run missed during downtime is skipped (core behavior); reminders are in-app only (no e-mail); the commission column shows for people who appear in Metas (a target or a won deal).

## Notes

- Items 1, 2, 3 and 6 are new screens. They ship as draft pull requests with demo data and screenshots, without backend wiring, until the screens are approved.
- Items 4 and 5 improved screens that already exist and shipped normally.
- All screens reuse each app's existing layout, tokens and Portuguese copy so the hub reads as one product.

## Dogfood findings: one simulated month

A fictional distributor (three customers, two suppliers, five items) ran one order from lead to payment on a local server built from core main, through `flutics query` and `flutics action` only. Path: contact, deal, quote, accept, confirmed order, shortage, purchase draft, approve, receive, reserve, shipment, delivery, invoice in two installments, Pix payment, month-end reports. Ranked by sales value.

| # | Finding | Effect on the first sale | Plan |
| --- | --- | --- | --- |
| D1 | Delivery does not touch stock. The shipment reached "Entregue" and the order stayed `confirmed`; the reservations stayed open and on-hand never dropped until a `ship` movement was posted by hand. The order events are PR 35 (waiting for the live cell). | After the first sale the stock screen is wrong, which is the first thing a distributor checks. | Issue stock and consume reservations on delivery, in Inventory, once PR 35 lands |
| D2 | Confirming an order through the API neither reserves stock nor raises a shortage (the Sales screen does both when the user confirms; callers outside the screen need the events in PR 35). Reserving is a three-call sequence that only the screen knows (release, reserve with item ids looked up from the product, set the result). A coffee order for 200 units against 0 on hand raised no alert until a replenishment run. | Overselling goes unnoticed until someone clicks Reservar. | Reserve and flag shortages on confirm |
| D3 | A purchase draft has no supplier on its header. Lines are grouped by supplier, but the order has no supplier, so Enviar fails with "email step needs recipients" and the list shows no supplier name. | The purchase flow cannot be shown end to end. | Set the supplier on the draft and default the recipients to its contacts |
| D4 | Receiving goods creates no payable and sets no cost (`std_cost_minor` stays empty). Billing has no supplier side at all (gap 3, draft PR 56). | No margin and no cash view for the month. | Gap 3, then cost on receipt |
| D5 | Invoice lines do not carry the product, so the product report shows "—"; invoice numbers read `NF-` but are not tax invoices (gap 12). | Revenue by product, the first month-end question, cannot be answered. | Carry the product code from the order line into the invoice line |
| D6 | "Limpar dados de exemplo" in Sales deletes every record, not only the sample ones. The banner is the only guard. | A user who typed real data before clicking loses it. | Mark sample rows, delete only those |
| D7 | Fixed pick lists are lighting-trade specific: customer segment (architect, contractor, distributor, retail, end customer, other) and product make policy. A bakery or a restaurant fits only "other". | Every non-lighting demo needs an explanation. | Make segments editable settings |
| D8 | Payment does not close the order and the month has no revenue by month, margin or income statement (gaps 1 and 10). | The owner cannot read the month. | Gaps 1 and 10 |
| D9 | API and agent traps: rows created by `merge_data` actions need a client-generated id; transaction arguments marked `optional` are required for API callers (`accept_quote` needs `client_ref`); `post_movement` is hidden from agents (`agent: false`); CLI sessions expire after minutes. | An agent or an integration cannot drive the suite without reading the screens. | Core and manifest cleanup |

Fix for both in PR 62: creating a supplier always failed (`save_supplier` was update-only and the form sent no id), and the sample data numbered its stock movements `MV-yymm-nnnnn`, the same series the platform issues, so no movement could be posted after loading the samples.

Fixed since: D1 (recording a delivery in Sales now issues the stock and consumes the reservation through `inventory.issue_for_delivery_v1`; partial deliveries keep the rest reserved) and D3 (drafts take the preferred supplier, else the cheapest active one). Behavior test: `tests/behavior/inventory-delivery-supplier.sh`.

Also fixed: D5 (invoice lines carry the product code, via `sales.order_lines_v2`), D6 (clear sample data deletes only rows created by the seed; a Sales install seeded before this change has no marker, so clearing deletes nothing there), D7 (segment list gains wholesale, food service, services, industry, public sector). Behavior test: `tests/behavior/sales-sample-billing-segment.sh`.

Also fixed: D4 (receiving a draft line sets the item cost, moving average at the line price, and each receipt opens one payable when Billing pulls `inventory.receipts_v2` (`bill_receipts`; behavior test `tests/behavior/inventory-receipt-cost-payable.sh`), and freight is not in the cost because drafts carry none) and D9 in part: `accept_quote` no longer needs `client_ref` (without one, a retry returns the quote's existing order), `save_bill` no longer needs `id`, `post_movement` is open to agents with confirmation, and every create-capable `save_*` action says its `id` must be a new UUID (the platform requires the key and cannot generate it). Fixed since: `snooze_conversation` and `close_conversation` in Inbox work without a `client_ref` (`tests/behavior/inbox-optional-client-ref.sh`). Still open: CLI sessions expiring after minutes is a core setting, not an app one. Behavior test: `tests/behavior/api-agent-traps.sh`.

## Business metrics (semantic layer)

Shipped in Sales: `semantic:` metrics over `line_facts`, `cost_entries`, `fixed_costs` and the imported `marketing.channel_spend_v1`, plus `semantic.cost_rules` for CAC, fixed costs and overhead (each spread by revenue share over product, category, state, city, channel and salesperson). Profit per product per state is the new panel on the Reports page; `tests/behavior/business-metrics.sh` checks it with known numbers.

| Metric | Definition |
| --- | --- |
| `revenue`, `units`, `order_count`, `aov`, `avg_selling_price` | Sums over confirmed order lines (not draft or cancelled); AOV = revenue / orders |
| `cogs` | `qty x unit_cost_minor` of the line snapshot. `lines_without_cost` counts lines with no snapshot, which understates COGS |
| `freight` | Per line from `shipping.shipment_line_freight_v1` (the data behind `order_line_freight`) |
| `taxes` | Line `tax_minor` estimates, subtracted from revenue as the profit definition asks |
| `labor` | Frozen labor cost of the line's completed work orders (hours x resource rate) |
| `gross_profit`, `gross_margin_pct` | revenue - cogs - freight - taxes - labor; over revenue |
| `cac_spend`, `cac` | Marketing spend of the month, spread by revenue; per new customer (first order of an account) |
| `contribution_profit` | gross profit - allocated CAC |
| `machine_costs` | Frozen machine cost (hours x workcenter rate) plus the per-hour production overhead of the line's completed work orders |
| `operating_profit` | contribution - machine - fixed costs - overhead (certified) |

Gaps and limits:

1. **Labor is in gross profit; machine and production overhead are in operating profit.** Production logs hours per resource (`log_time`, rate copied at entry) and now per worker (`worker`, the caller by default). `refresh_line_facts` copies the frozen `labor_cost_minor` of completed work orders onto the order line (`labor_minor`, metric `labor`), and `gross_profit` subtracts it; an order still in production adds none. `machine_costs` copies the frozen machine and overhead cost of completed work orders the same way (`machine_minor`) and `operating_profit` subtracts it with the allocated fixed and general costs; the machine rate is the workcenter's `rate_minor` (kind machine) in Production, so no new table. A work order still in production adds none. `tests/behavior/production-work-orders.sh`, `tests/behavior/sales-cost-recompute.sh`. The pay rate is per resource (workcenter), not per person, and only production, ops-admin and exec read it.
2. **`line_facts` is a snapshot, not live.** The `refresh_line_facts` schedule rebuilds it, and the cost rules allocate the current month (and the previous one early in the month); `refresh_line_facts` and `metrics.cost_run` can also be called by hand. Hooks cannot read imported views, so freight is passed in by the action, as for the cost snapshot. The `refresh_line_facts` schedule rebuilds it every 30 minutes.
3. **CAC is blended.** Spend is spread by revenue share, not by channel. `opportunities.source` (inbox, web, referral...) does not match the marketing channels (instagram, google...), and orders carry no campaign. The `channel` dimension is the opportunity source of the quote, `direto` otherwise.
4. **Fixed costs and overhead are typed into `fixed_costs`** (finance, one row per month, kind and category label; panel Custos fixos e rateio on Reports). There is no payables ledger by cost category yet; Billing payables could feed it. The demo seed fills the last six months.
5. **State and city** come from the order `ship_to` JSON, else the account's default shipping address, else `N/D`. Shipments carry their own `destination_uf`; the two can differ.
6. **Taxes** are the line estimates, not a tax engine; whether line totals are tax-inclusive is unconfirmed, so profit assumes revenue is what the customer pays including taxes.
7. **Single currency (BRL).** The `<Metric>` SDK component prints raw minor units, so money on the Reports page goes through a table with the app's own formatter; `<Metric>` shows counts only.
8. **Past months are recomputed by hand.** The schedule re-spreads CAC and costs only for the current month and, in its first three days, the previous one. Finance picks any month in Custos fixos e rateio and presses Recalcular rateio, which calls core's `metrics.cost_run` for that month (any first day; repeating replaces the rows). `line_facts` is not month-bound, so a recompute uses the revenue already there.
9. **No complete flag yet.** Core does not compare visible cost rows with `cost_runs` totals, so a user whose RLS hides rows is refused (`requires: [finance]`), not warned. Months with no spend or no revenue write no rows and say so in `cost_runs.note`.
10. **Metrics are for finance and ops-admin.** `line_facts` rows are finance and ops-admin only, so a plain sales user who calls `revenue` gets 0 rather than a refusal (core enforces `requires`, not row visibility). A sales-facing revenue view needs its own non-cost table.
11. **`clear_sample_data` left demo fixed costs and derived cost rows.** Fixed: seeding now calls `sales_seed_fixed_costs` before the sample stamp so demo `fixed_costs` share `created_at = sample_at`; `clear_sample_data` deletes only those (manual fixed costs stay), drops `line_facts` for removed order lines, and drops the fixed/overhead `cost_entries` of the demo months and kinds with their emptied `cost_runs`. Limit: a manual cost in the same month and kind loses its allocation too until finance presses Recalcular rateio (`metrics.cost_run`). `tests/behavior/sales-sample-billing-segment.sh`.

## CRM audit: lead to customer to quote to order

Walked end to end against a local server (lead, qualify, convert, quote, send, decline or accept, order, activities). Ranked by value to a small business.

| # | Finding | Status |
| --- | --- | --- |
| C1 | Converting a lead always created a new company and contact, so a repeat enquiry split one customer in two. | Fixed: reuses a company with the same name and a contact with the same email |
| C2 | Conversion dropped the lead's interest and next step, and left no task, so a converted deal could sit untouched. | Fixed: a note with the enquiry and a follow-up task due in 2 days, both linked to company, contact and deal |
| C3 | A deal could be lost with no reason through the API (only the screen asked), and kept 25% weight after loss or win. | Fixed: the database refuses moving a deal to lost without a reason (a deal created already lost is not checked), and the edit form no longer offers Perdida; won sets 100%, lost 0%, reopening restores 25% |
| C4 | Sending a quote left the deal at lead or qualified. | Fixed: sending moves an early deal to proposal |
| C5 | Accepting a quote left the company as prospect forever. | Fixed: an accepted quote makes the prospect an active customer |
| C6 | A discarded lead could never come back. | Fixed: Reabrir returns it to new |
| C7 | Contacts CSV import, duplicate merge for companies and contacts (also gap 8). | Fixed: `import_contacts` / `import_accounts` check every row on the server and follow the per-row choice; Duplicados lists pairs from the database and `merge_contacts` / `merge_accounts` (sales managers) move the history to the kept record |
| C8 | Activities cannot be edited, rescheduled or deleted after they are logged; no calendar or reminder (gap 9). | Fixed: `update_activity` and `delete_activity` (author or manager) and a week/month calendar that asks the server for the visible dates; reminders stay open (need a core scheduler) |
| C9 | A quote past its validity date can still be accepted. The pipeline flags it, but nothing stops it and a sent quote cannot be revised. | Fixed: a sent quote past its date is `expired` (derived), `accept_quote` refuses it and `renew_quote` sets a new date and logs a note; a sent quote is revised into a new draft revision (PR A) |
| C10 | A declined quote leaves the deal open with no prompt to follow up or mark it lost. | Fixed: the declined quote offers a follow-up task or marking the deal lost with a reason (existing `log_activity` and `move_opportunity`) |
| C11 | Saving a company or contact by hand does not warn about a same-name or same-email record. | Fixed in the forms: `contacts_match` / `accounts_match` warn while typing. Fixed: the save actions refuse an exact duplicate from an API caller unless `allow_duplicate` is sent (PR A) |

Behavior tests: `tests/behavior/sales-crm-flow.sh` (C1 to C6) and `sales-crm-import.sh`, `sales-crm-merge.sh`, `sales-crm-activities.sh`, `sales-crm-quote-expiry.sh`, `sales-crm-duplicate-warning.sh` (C7 to C11).

### CRM screens: what was built

Matching lives once in SQL (`sales_contact_matches`, `sales_account_matches`: e-mail, last 10 phone digits, tax id digits, name without accents or legal suffix) and is shared by the form warning, the import review, the import itself and the duplicate finder, so they agree. `apps/sales/src/domain/crmDedupe.ts` keeps only the same rules for rows of one file.

- **CSV import.** `import_contacts` / `import_accounts` take an import id and up to 1000 rows with an optional decision (skip, update, create). The server validates and matches each row itself (a row with a match and no decision is skipped), isolates a bad row so it does not stop the others, and records counts and per-row errors in `crm_imports` (read by `import_result`). A retry with the same import id changes nothing. The review step asks `import_contact_matches` / `import_account_matches`. Unlike the first plan, there are no unique indexes on e-mail or tax id: they would reject saves the user is allowed to confirm.
- **Duplicates and merge.** `contact_duplicate_pairs` / `account_duplicate_pairs` (500 pairs) feed the finder; `merge_contacts` / `merge_accounts` need `sales-manager` or `ops-admin`, accept only picks that equal one of the two records and sit on an allow-list, soft-delete the loser, repoint activities, deals, quotes, links (and for companies orders, converted leads and addresses) and write a note on the kept record. The owner is not pickable.
- **Activities.** `update_activity` / `delete_activity` are limited to the author and `sales-manager` (RLS on delete matches). The calendar uses `activities_list` with `due_from` / `due_to`.
- **Quotes.** `expired` is derived in `quotes_list` and `quote_detail` (sent and `valid_until` before today in the workspace time zone); `accept_quote` refuses with QUOTE_EXPIRED; `renew_quote` needs a sent quote and a date from today on.
- **Known limits.** `save_contact` / `save_account` refuse an exact duplicate (same e-mail; same tax id or company name) unless the call sends `allow_duplicate: true`; the other writers (seed, lead conversion, import, `create_contact_v1`) bypass the check. Merge repoints Sales rows and records the move in `merges` (read through `account_merges_v1` / `contact_merges_v1`): Billing clients and Inbox conversations and participants keep their stored id but read and import as the kept record. Inbox's exported `conversations_v1` still carries the stored id (exports cannot join imported views). The finder compares with sequential scans (fine for thousands of rows, add expression indexes beyond that). Reminders need a core scheduler.

## ERP audit: purchase to stock to sale to cash

Walked end to end against a local server built from core main, through `flutics action` and `flutics query`: purchase draft, approve, send, receive (partial, then complete, then over), stock, sales order, delivery, invoice in two installments, partial and full payment, reversal, void; payables (bill, pay); stock adjustments, transfers, counts and alerts; billing (over-invoicing, mismatched installments, overpayment, overdue). Ranked by value to a small business buyer.

| # | Finding | Status |
| --- | --- | --- |
| E7 | **A fresh workspace could not install the suite.** Sales and Billing imported each other, and Inventory imported Billing, which imports Sales, which imports Inventory. The platform refuses an import of an app that is not published yet (`internal/core/apps.go` resolves every import against a live app; the manifest has no optional or deferred import), so no publish order worked and `publish_order.py --all` reported "import cycle". | Fixed: imports now run one way, see "Import graph" below. `scripts/fresh-install.sh` builds core from main, starts an empty workspace and publishes the whole suite in order (`BEHAVIOR=1` also runs `tests/behavior`). |
| E1 | "Enviar ao fornecedor" always failed with "nothing to update": the send action updated `sent_to` from an argument the screen never sends. | Fixed: the argument defaults to empty and the draft takes the supplier's contacts that receive drafts |
| E2 | A manual Saída or Transferência could take stock that orders had reserved (20 reserved, 25 on hand, issue 20 left 5 on hand and 20 reserved), so the next shipment failed or the order oversold. | Fixed: the database refuses a manual issue or transfer that leaves less than the reserved quantity; shipments and assembly still consume their own reservation |
| E5 | A bill entered by mistake could not be removed, only paid. | Fixed: Cancelar conta on Contas a pagar (`void_bill`); only an open bill can be cancelled, a cancelled bill cannot be paid or rewritten |
| E6 | Faturas showed no overdue signal: the list read "Emitida" for an invoice with an installment 3 months late. | Fixed: the list shows "Vencida · valor" with the past-due amount net of partial payments (`overdue_minor`) |
| E4 | A count or an adjustment could be posted with no reason, which leaves no audit trail for a hand-set balance. | Fixed: both need a reason, in the form and in the database |
| E3 | A transfer from a location to itself was accepted and wrote a ledger line. | Fixed: refused |
| E8 | Bill, approve, pay: there is no approval step. Whoever enters a bill can pay it. | Fixed (PR 78). `approval` columns on bills with a `bill_approval_threshold_minor` setting; `approve_bill`, `reject_bill` and `set_bill_approval_threshold` need `finance-admin` or `ops-admin`; a bill at or above the threshold cannot be paid until approved, and changing its amount voids the approval. |
| E9 | No credit notes. A paid invoice can only be corrected by reversing every payment and then voiding; there is no partial credit or refund record. | Fixed (PR 78). `credit_notes` table (read-only under RLS), `issue_credit_note` (idempotent by `client_ref`, capped at the open balance) and `void_credit_note`; net paid and aging subtract issued credit. |
| E10 | Low-stock alerts are raised only when a movement happens. An item whose minimum is set above its stock (12 below minimum on the Estoque KPIs, 2 alerts) raises nothing until it moves; Reposição covers it by hand. | Fixed (PR 78). Saving an item recomputes its alert from available stock (opens or resolves it). It opens an alert only and drafts no purchase. |
| E11 | A purchase line accepts a receipt above the ordered quantity with no warning. | Fixed (PR 78). `receipt_tolerance_pct` setting (default 5); a receipt above the ordered quantity plus tolerance is refused, and `receiving_lines` shows the excess. |
| E12 | Reversing a movement works only for transfers (the screen hides it elsewhere); a wrong receipt or issue is corrected with a count. | Fixed (PR 78). `reverse_movement` per kind (receipt, issue, transfer); refuses when the stock was already consumed. Known limit fixed in PR A: Billing cancels the open payable of a reversed receipt or flags a paid one (see the plan above). |
| E13 | Callers outside the screens: confirming an order does not reserve, delivery does not issue stock and payment does not close the order. | Fixed. Confirm, delivery and payment events were already wired (`reservation_requested`, `delivery_recorded`, `order_payment_changed`); the last gap was closing: `sales_close_if_settled` now closes a delivered order once its paid total covers it, from the payment event and from the delivery that completes the order. A reversal does not reopen a closed order (closed is terminal). Behavior test: `tests/behavior/order-to-cash-api.sh`. |

Behavior test: `tests/behavior/erp-audit-fixes.sh`. Checked and fine: over-invoicing is refused, installments must add up to the invoice total, overpayment is refused, a paid or partly paid invoice cannot be voided, a repeated payment key is idempotent, a receipt sets the item cost, and a partial receipt moves the draft to "partially received".

## Import graph

Arrow = "imports from"; the number is how many exports the app imports. The graph has no cycle, so `publish_order.py --all` and `scripts/fresh-install.sh` can install a fresh workspace. Core has no optional or deferred import, so the rule is: **an app imports only apps below it** (inventory, shipping, marketing, production, sales, then billing, inbox and command-center). Data that has to flow upward goes through a call in the app that sits higher:

- Receipts: Inventory exports `receipts_v1` (frozen, no PO columns) and `receipts_v2` (with `po_id` / `po_number`); Billing pulls `receipts_v2` with `bill_receipts` (one bill per stock movement, repeat-safe), run when Contas a pagar opens or by an API caller. Receipts before 2026-12-07 were billed by the old screen call and are skipped; receipts the old screen billed on or after that date, in a workspace that upgrades later, would be billed twice (void the duplicate).
- Payments: Sales keeps `order_payments`. Billing's `record_payment` and `reverse_payment` emit `billing.order_payment_changed.v1` (the order's paid total) and Sales subscribes with `set_order_payment_v1` as `finance`, so API-only payments reach Sales too. Delivery is asynchronous and at least once; the total replaces the stored one, and a delivered order whose paid total covers it is closed. Orders paid before this change are not re-sent.

```mermaid
flowchart LR
  billing["billing"] -->|1| inventory["inventory"]
  billing["billing"] -->|3| sales["sales"]
  command_center["command-center"] -->|1| billing["billing"]
  command_center["command-center"] -->|2| inventory["inventory"]
  command_center["command-center"] -->|1| legal["legal"]
  command_center["command-center"] -->|1| marketing["marketing"]
  command_center["command-center"] -->|1| people["people"]
  command_center["command-center"] -->|2| production["production"]
  command_center["command-center"] -->|2| sales["sales"]
  command_center["command-center"] -->|2| shipping["shipping"]
  inbox["inbox"] -->|5| sales["sales"]
  production["production"] -->|1| inventory["inventory"]
  sales["sales"] -->|9| inventory["inventory"]
  sales["sales"] -->|1| marketing["marketing"]
  sales["sales"] -->|11| production["production"]
  sales["sales"] -->|1| shipping["shipping"]
```
