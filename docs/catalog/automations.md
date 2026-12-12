# Automations: state that updates itself

Rule: a status is typed by hand only when no system knows it. Manual edit always stays as a fallback, and each record shows where its status came from.

```mermaid
flowchart LR
  subgraph Fora[External systems]
    A[Ad and social platforms]
    C[Carriers]
    B[Bank / payments]
    M[Machines / shop floor]
    S[E-signature]
  end
  subgraph Flutics
    K[Connector: poll on a schedule or receive webhook]
    I[Intake action: validated, idempotent]
    O[Outbox + dispatcher]
    D[Department apps]
    CC[Command Center]
  end
  A & C & B & M & S --> K --> I --> D
  I --> O --> D
  D --> CC
```

## What the platform has (read in `flutics/flutics` README and manifest types)

| Need | Today |
|---|---|
| Call an external API from an app | Yes: `call_webhook` actions (host allowlist, secrets vault) |
| External script pushes data in | Yes: call an app action with an API token |
| Event queue | Yes: transactional outbox and dispatcher (`emits` / `subscribes`) for platform and app business events |
| Scheduled app actions (poll every N min) | Yes: `schedules:` on any action |
| Receive third-party webhooks | Not found |
| Per-account OAuth to ad/social platforms | Not found (user OAuth exists for Snowflake) |

## Business events already wired

| Event | Publisher | Consumer action | Effect |
|---|---|---|---|
| `sales.order_confirmed.v1` | Sales | Billing `invoice_order_v1` | Creates the order's invoice and installments. |
| `sales.reservation_requested.v1` | Sales | Inventory `replace_reservation_v1` | Replaces the order's reservations for the revision with its current material needs. |
| `inventory.order_reserved.v1` | Inventory | Sales `apply_reservation_v1` | Sets the order to full, partial or pending (when a full reservation is required). |
| `sales.order_cancelled.v1` | Sales | Inventory `release_order_v1` | Releases the cancelled order's reservations. |
| `sales.order_cancelled.v1` | Sales | Production `cancel_for_order_v1` | Cancels the cancelled order's open work orders. |
| `sales.order_cancelled.v1` | Sales | Billing `cancel_for_order_v1` | Voids the cancelled order's open invoices and installments; a paid invoice is flagged for a credit note. |
| `sales.work_order_requested.v1` | Sales | Production `create_for_line_v1` | Creates one work order per produced line. |
| `sales.delivery_recorded.v1` | Sales | Inventory `issue_for_delivery_v1` | Ships the delivered quantity and consumes the line's reservations; a line delivered in full releases the component reservations still active on it. |
| `shipping.shipment_dispatched.v1` | Shipping | Sales `apply_shipment_v1` | Moves the order to in_fulfillment or shipped, following what the dispatch covers. |
| `shipping.shipment_delivered.v1` | Shipping | Sales `apply_shipment_v1` | Records the shipment's deliveries; the order follows to delivered. |
| `billing.order_payment_changed.v1` | Billing | Sales `set_order_payment_v1` | Stores the order's paid total. |
| `sales.product_needs_item.v1` | Sales | Inventory `ensure_item_v1` | Creates the Inventory item for a product that has none. |
| `sales.order_gate_changed.v1` | Sales | Production, Shipping `apply_order_gate_v1` | Holds or releases the order's production and shipments. |

Events are at least once per correlation id (the order id; the two shipping events use the order number), so a retry never moves a reservation or a shipment twice in the other direction.

## Map

| Area | Source | State that changes by itself | Needs |
|---|---|---|---|
| Marketing | Meta, Google, TikTok, LinkedIn | campaign live/paused/ended, spend, reach, leads; over-budget alert | OAuth, schedule |
| Shipping (own fleet) | driver screen | out for delivery, delivered, exception | built as mock + action |
| Shipping (external carriers) | not tracked for now: carrier name and tracking number are recorded | none automatically | future managed service |
| Billing | bank / payment provider | paid, partially paid, overdue | webhook |
| Production | machine signals or operator terminal | station running/stopped, produced quantity | webhook (gateway) |
| Legal | e-signature provider; dates | signed; renewal due | webhook, schedule |
| Sales | e-signature, forms, inbox | contract signed → order confirmed | webhook |
| Inventory | supplier invoices, carriers | inbound expected, received | webhook, schedule |
| People | e-signature; dates | onboarding steps, probation and document expiry | webhook, schedule |

## Carriers (owner decision)

- **Own fleet:** we track it, through the driver screen and `report_tracking_v1` (idempotent on `external_id`; older events never move state back; `delivered` is final). Dispatch and delivery publish `shipping.shipment_dispatched.v1` and `shipping.shipment_delivered.v1`.
- **External carriers:** only a carrier name and tracking number. No connectors now.
- **Later:** automatic tracking of external carriers, sold as a managed service. Not designed or priced. A quick search found no ratified cross-carrier standard, so it would need one adapter per carrier.

## Order of work

1. Own fleet tracking (driver screen, tracking action and events).
2. Platform: signed inbound webhooks, OAuth connections.
3. Marketing, in this order of request: Meta, TikTok, YouTube, Google (verify each provider's OAuth and review requirements).
4. Managed carrier tracking, when it is sold.

Every connector: idempotent on the external id, never moves a state backwards, records source and last sync, raises an alert when sync goes stale (not built yet).
