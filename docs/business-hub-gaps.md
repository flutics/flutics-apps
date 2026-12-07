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
| 4 | Printable quote | CRM | The customer receives a document, not a screen. Quote detail has no print view. | Improve the existing quote page |
| 5 | Late deliveries on purchase orders | ERP | Minutas already lists open orders with received quantity and expected date, but nothing marks an order as late. | Improve the existing Minutas page |
| 6 | Count sheet: count many items in one session | ERP | One item at a time can be counted in Movimentar; a warehouse counts a shelf. | New Inventory screen |
| 7 | Product categories and price lists | ERP | Catalog is flat; distributors expect tiered prices. | Manifest and Sales change |
| 8 | Contacts CSV import, Sales exports for companies and contacts, duplicate merge | CRM | Companies already import from CSV. Sales exports only Pipeline and Orders (Inventory and Billing have more). | Sales change |
| 9 | Activity calendar and reminders | CRM | Activities have tabs including overdue, but no calendar or reminder. | Sales change |
| 10 | Cash flow and simple income statement | ERP | Builds on payables (3). | Billing, after 3 |
| 11 | Cross-app deep links and one search | Hub | The SDK cannot open another app, so each app is an island inside the shell. Needs a core SDK API. | Core change, not in this repo |
| 12 | Payment links (Pix, boleto) and tax invoices | ERP | Large integrations; out of scope for the first sale. | Later |
| 13 | Sales targets and commissions | CRM | Nice for managers; not a blocker. | Later |

## Notes

- Items 1, 2, 3 and 6 are new screens. They ship as draft pull requests with demo data and screenshots, without backend wiring, until the screens are approved.
- Items 4 and 5 improve screens that already exist and ship normally.
- All screens reuse each app's existing layout, tokens and Portuguese copy so the hub reads as one product.
