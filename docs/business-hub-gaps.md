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
| 1 | Sales reports over time: forecast by close month, revenue by month, win rate by owner and source, quote conversion | CRM | Every buyer asks "what will we close this quarter". The Pipeline shows open value, weighted value, month won and conversion, but nothing over time or by owner. | New Sales screen (draft with demo data) |
| 2 | Leads: a lead record that is captured, qualified and converted into company, contact and deal | CRM | A deal can start at the `lead` stage, but it needs a company first. There is no lead record for a web form or a campaign to feed, and Marketing only counts leads per campaign. | New Sales screen (draft) |
| 3 | Accounts payable: supplier bills, due dates, payment run | ERP | Billing only covers receivables. A finance buyer needs both sides of cash. | New Billing screen (draft) |
| 4 | Printable quote | CRM | The customer receives a document, not a screen. Quote detail has no print view. | Done (PR 58) |
| 5 | Late deliveries on purchase orders | ERP | Minutas already lists open orders with received quantity and expected date, but nothing marks an order as late. | Done (PR 55) |
| 6 | Count sheet: count many items in one session | ERP | One item at a time can be counted in Movimentar; a warehouse counts a shelf. | New Inventory screen |
| 7 | Product categories and price lists | ERP | Catalog is flat; distributors expect tiered prices. | Manifest and Sales change |
| 8 | Contacts CSV import, Sales exports for companies and contacts, duplicate merge | CRM | Companies already import from CSV. Sales exports only Pipeline and Orders (Inventory and Billing have more). | Export done (PR 60); import and merge open |
| 9 | Activity calendar and reminders | CRM | Activities have tabs including overdue, but no calendar or reminder. | Sales change |
| 10 | Cash flow and simple income statement | ERP | Builds on payables (3). | Billing, after 3 |
| 11 | Cross-app deep links and one search | Hub | The SDK cannot open another app, so each app is an island inside the shell. Needs a core SDK API. | Core change, not in this repo |
| 12 | Payment links (Pix, boleto) and tax invoices | ERP | Large integrations; out of scope for the first sale. | Later |
| 13 | Sales targets and commissions | CRM | Nice for managers; not a blocker. | Later |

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

Also fixed: D4 (receiving a draft line sets the item cost, moving average at the line price, and the receive dialog opens one payable per receipt through `billing.bill_receipt_v1`; behavior test `tests/behavior/inventory-receipt-cost-payable.sh`; the bill is created by the screen, so an API caller must call that action itself, and freight is not in the cost because drafts carry none) and D9 in part: `accept_quote` no longer needs `client_ref` (without one, a retry returns the quote's existing order), `save_bill` no longer needs `id`, `post_movement` is open to agents with confirmation, and every create-capable `save_*` action says its `id` must be a new UUID (the platform requires the key and cannot generate it). Still open: `snooze_conversation` and `close_conversation` in Inbox bind an optional `client_ref` in an assertion and fail without it; CLI sessions expiring after minutes is a core setting, not an app one. Behavior test: `tests/behavior/api-agent-traps.sh`.
