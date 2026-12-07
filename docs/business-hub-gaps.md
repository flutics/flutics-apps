# Business hub: CRM and ERP gap list

Audit of `apps/` against what a small business expects from a full CRM and ERP, ranked by sales value (how much the gap costs us in a demo or a first sale). Status of each area is read from the manifests and pages in this repo, not from the roadmap.

## What the suite already covers

| Area | Where | State |
| --- | --- | --- |
| Companies, contacts, activities | Sales | Lists, detail pages, activity log with due dates |
| Pipeline | Sales | Six stages, move a deal between stages, value and probability per deal |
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
| 1 | Sales reports: forecast, win rate, revenue by month, quote conversion | CRM | Every buyer asks "what will we close this quarter". Today the numbers exist but no screen shows them. | New Sales screen (draft with demo data) |
| 2 | Pipeline totals: open value, weighted forecast, win rate on the board itself | CRM | The first screen a manager opens should answer the question. | Improve the existing Pipeline |
| 3 | Leads: capture, qualify, convert to company, contact and deal | CRM | A deal starts as a lead, not as a company. Marketing only counts leads per campaign; there is no lead record to hand to Sales. | New Sales screen (draft) |
| 4 | Accounts payable: supplier bills, due dates, payment run | ERP | Billing only covers receivables. A finance buyer needs both sides of cash. | New Billing screen (draft) |
| 5 | Printable quote and order | CRM | The customer receives a document, not a screen. | Improve the existing quote page |
| 6 | Purchase orders list with receiving status | ERP | Drafts and receiving exist but there is no list of what is on order and late. | New Inventory screen |
| 7 | Stock count (cycle count) with adjustment | ERP | The `count` movement exists; there is no screen to run a count. | New Inventory screen |
| 8 | Product categories and price lists | ERP | Catalog is flat; distributors expect tiered prices. | Manifest and Sales change |
| 9 | CSV import and export for companies and contacts, duplicate merge | CRM | Needed to move a customer in on day one. | Sales change |
| 10 | Activity calendar and reminders | CRM | Activities exist as a list only. | Sales change |
| 11 | Cash flow and simple income statement | ERP | Builds on payables (4). | Billing, after 4 |
| 12 | Cross-app deep links and one search | Hub | The SDK has no way to open another app, so each app is an island. Needs a core SDK API. | Core change, not in this repo |
| 13 | Payment links (Pix, boleto) and tax invoices | ERP | Large integrations; out of scope for the first sale. | Later |
| 14 | Sales targets and commissions | CRM | Nice for managers; not a blocker. | Later |

## Notes

- Items 1, 3, 4, 6 and 7 are new screens. They ship as draft pull requests with demo data and screenshots, without backend wiring, until the screens are approved.
- Items 2 and 5 improve screens that already exist and ship normally.
- All screens reuse each app's existing layout, tokens and Portuguese copy so the hub reads as one product.
