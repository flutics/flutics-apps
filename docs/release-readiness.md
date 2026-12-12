# Release readiness: business suite on core 1.9.1

Audit date: 2026-12-12. Target: sell the CRM/ERP suite (Sales, Billing, Inventory,
Production, Inbox, Command Center) to small businesses running Flutics core **v1.9.1**.
No live cell was touched; everything below ran on a local cell built from tag `v1.9.1`
(commit `d9728ae`) with a throwaway Postgres 16.

## Verdict

**Pilot-ready: yes** for Sales + Billing + Inventory + Production + Command Center, after the
two cancellation fixes in this change. **Suite-ready for every paying SMB: no** — Inbox cannot
send or receive real messages, and Billing still has no tax invoice (NF-e) or bank
reconciliation. Those are product/knowledge gaps, not regressions. Billing now prints an
invoice and a carnê, generates a Pix BR Code from the company key, records the boleto line by
hand and lists overdue installments for dunning.

## App status

| App | Version | Status | Blocking bugs | Missing basics a paying SMB expects |
| --- | --- | --- | --- | --- |
| Sales (CRM) | 0.8.2 | Ready | None found. Cancelled orders now fan out to Production and Billing (fixed here); before, they kept work orders and open invoices alive. | Printable/emailed order confirmation (quotes print, orders do not); screen to revise a confirmed order (only quotes revise); attachments on accounts/quotes/orders. |
| Billing | 0.6.1 | Ready for internal invoices | Cancellation did not cancel the invoice; fixed here (open invoice + installments are voided, a paid one is flagged for a credit note). | NF-e/tax fields and cancellation event, and bank reconciliation. Printable invoice/carnê, Pix BR Code (from the company key) and an overdue-dunning screen are in this change; the boleto line is typed by hand, with no bank integration. |
| Inventory | 0.5.5 | Ready | None found. | Barcode/QR scanning, purchase order print/email to the supplier, stock valuation report, lot expiry/shelf-life. |
| Production | 0.4.3 | Ready | Cancelled orders left open work orders (fixed here). | Routings/planned capacity (only logged hours), automatic receipt of finished goods, scrap/rework/by-products, shop calendar and shifts. |
| Inbox | 0.7.0 | **Not ready** | Outbound replies are only queued (no Meta Graph call) and inbound arrives only through the `meta_webhook_intake` SQL stub. | Real Instagram/Facebook/WhatsApp send and receive, attachments, WhatsApp templates, notifications outside the app. Sell it only as a conversation log, or leave it out of the offer. |
| Command Center | 0.5.1 | Ready | None found. | Alert delivery (email/WhatsApp); event delivery/retry counters in the UI (core 1.9.1 exposes them over HTTP, but no query/action feeds the Command Center); custom board layouts. |

Supporting apps in the same install (outside the requested suite, verified at install and by UI
smoke only): Shipping 0.3.2 is usable but a cancelled order's planned shipment must be moved to
`cancelada` by hand; Roadmap 0.2.0 and Legal 0.1.6 are usable for records; People 0.2.1 is
usable for records; Marketing 0.2.1 has no ad-platform OAuth, so spend and leads are manual.

## Verification run

- `scripts/fresh-install.sh` against core `v1.9.1`, empty Postgres 16, empty workspace:
  all **11 apps** published in dependency order (`inventory, legal, marketing, people,
  roadmap, shipping, production, sales, billing, inbox, command-center`).
- All **49 behavior scripts** pass, including the new `tests/behavior/order-cancel-fanout.sh`.
- `DEMO=1` pass: interrupted run stops after 600 actions, resume completes, a clean rerun with
  `--clear-sample` creates no rows, and `scripts/demo-company/check.mjs` validates links,
  invoice arithmetic and every Command Center KPI (`check: ok`).
- `npm run typecheck` clean. Root `vitest` 100/100. App tests: Sales 36, Billing 13, Inbox 4,
  Command Center 33, Roadmap 5 — all pass.
- `scripts/check.sh` clean (typecheck, vendored UI sync, staged-file scan).
- Real-shell UI smoke on the local cell: 50 desktop routes across the six suite apps plus the
  detail pages, and 9 mobile routes; no page errors, no HTTP 5xx, no horizontal overflow.
  One benign Chromium `Permissions-Policy` console warning on Inventory's Movimentar page.
- Manifests validate with the v1.9.1 CLI.

Not verified: the live cell (intentionally not published), real Meta/WhatsApp traffic, email
delivery, and the Playwright screenshot suites beyond a partial Sales run (they use mocked SDK
data and are not a release gate).

## Blocking bugs fixed in this change

1. **Cancelled order kept its production work orders.** Sales emits
   `sales.order_cancelled.v1`, but Production only subscribed to gates and work-order requests.
   A cancelled order could stay in production and consume material. Production now subscribes
   to the cancellation and runs its existing `cancel_for_order_v1` action.
2. **Cancelled order kept an open, dunnable invoice.** Billing created the invoice on
   `sales.order_confirmed.v1` and never reacted to cancellation. Billing now subscribes to the
   cancellation:
   - nothing delivered and nothing paid: the invoice and its installments are voided;
   - nothing delivered but partially paid: paid history stays, the remaining installments are
     voided so the cancelled remainder disappears from receivables and the payment button, and the
     invoice is flagged for a refund or credit note;
   - any delivered quantity: the invoice is never voided automatically (shipped goods stay
     billed); it is flagged and noted so finance adjusts it.

   A paid or delivered invoice gets `order_cancelled_at`, a note and a visible banner and list
   pill instead of being silently changed.

All cases are covered by `tests/behavior/order-cancel-fanout.sh` (unpaid, partially paid, fully
paid and partially delivered).

## Go/no-go

- **Go (controlled pilot):** Sales, Billing, Inventory, Production, Command Center on core 1.9.1,
  billed as an internal CRM/ERP with manual invoicing and manual WhatsApp.
- **No-go (self-serve sale of the full suite):** ship Inbox only after Meta send/receive is
  real; keep tax invoices (NF-e), automatic boleto issuance and bank reconciliation out of the
  first offer. Pix is a static BR Code (no gateway), so reconcile payments by hand.
