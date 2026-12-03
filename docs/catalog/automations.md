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
| Event queue | Yes for platform events: transactional outbox and dispatcher (`internal/events`). Not yet for app business events |
| Scheduled app actions (poll every N min) | Not found |
| Receive third-party webhooks | Not found |
| Per-account OAuth to ad/social platforms | Not found (user OAuth exists for Snowflake) |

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

- **Own fleet:** we track it, through the driver screen and `report_tracking_v1` (idempotent on `external_id`; older events never move state back; `delivered` is final).
- **External carriers:** only a carrier name and tracking number. No connectors now.
- **Later:** automatic tracking of external carriers, sold as a managed service. Not designed or priced. A quick search found no ratified cross-carrier standard, so it would need one adapter per carrier.

Not yet wired: publishing `shipping.shipment_delivered.v1` from `report_tracking_v1` (needs the dispatcher).

## Order of work

1. Own fleet tracking (mock and action ready).
2. Platform: scheduled actions, signed inbound webhooks, OAuth connections.
3. Marketing, in this order of request: Meta, TikTok, YouTube, Google (verify each provider's OAuth and review requirements).
4. Managed carrier tracking, when it is sold.

Every connector: idempotent on the external id, never moves a state backwards, records source and last sync, raises an alert when sync goes stale (not built yet).
