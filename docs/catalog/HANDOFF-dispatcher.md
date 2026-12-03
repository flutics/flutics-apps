# Handoff: event outbox and dispatcher (platform repo)

Audience: an engineer or agent working in the Flutics platform repo (`flutics/flutics`), not in `flutics-apps`. Nothing here is implemented yet. Apps in this repo already expose the consumer actions; this brief covers the platform half.

Read first, in this repo (PR #30):
- `docs/catalog/events.asyncapi.yaml`: the 6 events, payloads and the 12 subscriptions (`x-subscriptions`).
- `docs/catalog/processes/order-to-cash.bpmn`: the process the events implement.
- `apps/*/flutics.yaml`: the `*_v1` actions and their `kind: action` exports.
- `apps/command-center/src/Automations.tsx` and `Orders.tsx`: the UI that expects this to exist (placeholder data today).

> Check first: the platform README describes an existing transactional outbox and dispatcher for platform events (`internal/events/outbox.go`, `SKIP LOCKED`, `NOTIFY`, retries). Extend it where possible instead of building a second one in steps 2 and 5. External sources are covered in [automations.md](automations.md).

## Goal

When an app changes state, an event is recorded in the same database transaction, then delivered at least once to every subscribed app action, with retries, a dead-letter state, a pause switch and an audit trail. No app calls another app directly.

## What already exists in the apps (do not redo)

| Event | Consumer action (exported, `share_with` the publisher) | App |
| --- | --- | --- |
| `sales.order_confirmed.v1` | `reserve_for_order_v1` (existing), `intake_order_v1`, `open_receivable_v1` | inventory, production, billing |
| `sales.order_cancelled.v1` | `release_order_v1` (existing), `cancel_for_order_v1`, `void_receivable_v1` | inventory, production, billing |
| `production.work_order_completed.v1` | `intake_shipment_v1` | shipping |
| `shipping.shipment_dispatched.v1` | `mark_shipped_v1` | sales |
| `shipping.shipment_delivered.v1` | `mark_delivered_v1`, `release_invoice_v1` | sales, billing |
| `billing.invoice_paid.v1` | `close_order_v1` | sales |

Not built: `command-center.record_order_event_v1` (marked `status: planned`), and the publishing side in every app (no app writes events yet).

Idempotency conventions already in the actions:
- `intake_order_v1`, `intake_shipment_v1`, `open_receivable_v1` take a required `client_ref` (uuid, unique). Pass a UUID v5 derived from `event.id` (plus `line_id` for production, one call per produced line).
- `reserve_for_order_v1` and `release_order_v1` take a `source_key`; pass `event.id` plus the consumer name. A repeat fails with code `DUPLICATE`.
- `cancel_for_order_v1` is repeatable (no-op on second run). `void_receivable_v1` and `release_invoice_v1` are repeatable once the receivable exists, and return `NOT_READY` before that.
- Rules the publishers must enforce, because the actions do not: `work_order_completed` is published only when all produced lines of the order are done (`intake_shipment_v1` creates a shipment unconditionally); `invoice_paid` is published only when the order's receivable is fully settled (`close_order_v1` closes unconditionally).
- `release_invoice_v1` currently only marks the receivable `released`; it does not block invoice issuing yet.
- `mark_shipped_v1`, `mark_delivered_v1`, `close_order_v1` return `INVALID_STATE` when the order is already past that step.
- Error codes the dispatcher must understand: `DUPLICATE` and `ALREADY_APPLIED` mean already applied (success, flagged `deduplicated`). `NOT_READY` (billing release/void before the receivable exists) is retryable. `INVALID_STATE` means the order cannot take this step (for example never confirmed or cancelled): retry, then dead-letter; never treat it as success. Every other error is a failure to retry.
- `mark_shipped_v1`, `mark_delivered_v1` and `close_order_v1` return `ALREADY_APPLIED` when the order is at or past the target state.
- `open_receivable_v1` returns `DUPLICATE` if a receivable for the order exists.

## Build order

Do these in order; each step is shippable on its own.

1. **Confirm the open questions** (below) with the platform owner before writing code.
2. **Outbox table, per app schema.** Add to each publishing app's schema (Sales, Production, Shipping, Billing) a platform-managed table `{schema}.event_outbox`: `id uuid pk`, `type text`, `subject text`, `correlation_id text`, `data jsonb`, `created_at timestamptz`, `dispatched_at timestamptz null`. Platform-created, not declared in app manifests, and not writable by app users.
3. **Publish primitive.** Let a manifest action declare `emits:` (event type plus a mapping from action args or the affected row to the payload). The runtime inserts the outbox row inside the action's transaction, so a rolled-back change emits nothing. Fallback if `emits:` is too big: a SQL helper `{schema}.emit_event(type, subject, data)` callable from existing `hooks:` triggers. Validate the payload against the AsyncAPI schema at publish time and reject unknown event types and types outside the publisher's own slug prefix.
4. **Registry.** Load `events.asyncapi.yaml` (or an app-manifest equivalent) into a platform table of event types and subscriptions: `subscriptions(id, event_type, consumer_app, action, enabled, created_by)`. Source of truth stays the catalog file; the table holds runtime state (`enabled`, counters).
5. **Dispatcher worker.** One worker (or small pool):
   - Claim rows with `select ... for update skip locked`, batch of N, ordered by `created_at`. Use `LISTEN/NOTIFY` as a wake-up, with a polling fallback every few seconds.
   - For each outbox row and each enabled subscription, insert a `deliveries` row (`event_id`, `subscription_id`, `status`, `attempts`, `next_attempt_at`, `last_error`) with a unique `(event_id, subscription_id)`.
   - Execute the consumer action as a service identity, passing the idempotency args described above, plus the CloudEvents envelope fields it needs.
   - Mark `dispatched_at` on the outbox row once every delivery row exists, not once they succeed.
6. **Delivery state machine.** `pending` to `running` to `done`; `running` to `retrying` (exponential backoff with jitter, for example 10s, 1m, 5m, 30m, 2h) to `dead` after the cap (suggest 6 attempts). `dead` rows are never retried automatically. Order guarantee: per `correlation_id` (the order), deliver in `created_at` order; across orders no ordering.
7. **Permissions.** The dispatcher runs as a service identity. It may call only an action that is exported to the publisher via `share_with` and named in an enabled subscription. Add the dispatcher's identity to the consumer-side authorization if `share_with: [app:publisher]` alone does not cover a platform caller (open question 2). Never let it call unexported actions. The new exported actions have no `require:`; the target tables' RLS still applies, so the service identity must belong to the groups those tables require (for example `finance` for `receivables`, `production` for `work_orders`) or the platform must run actions with a system role. Decide this in open question 2.
8. **Control API.** Endpoints for the Automations tab: list event types and subscriptions with counters; pause/resume a subscription; list `dead` deliveries; retry one delivery; replay an event (creates new delivery rows with the same idempotency keys, so consumers dedupe). Gate by group `ops-admin`.
9. **Observability.** Per-subscription counters (ok, retrying, dead), age of the oldest pending outbox row, and an alert when the outbox age or the dead count crosses a threshold; feed these into the command-center health export.
10. **Wire the apps.** In each publisher add the `emits:` declarations: sales (`confirm_order` to `order_confirmed`, `cancel_order` to `order_cancelled`), production (when a work order reaches `concluida` and all lines of the order are done, `work_order_completed`), shipping (stage `transito` to `shipment_dispatched`, `entregue` to `shipment_delivered`), billing (payment that fully settles the order's receivable to `invoice_paid`). Patch-bump each app.
11. **Replace the placeholders in command-center.** Back `Orders.tsx` and `Automations.tsx` with real queries/actions over step 8; the "Avançar" button should call the producing app's action, not edit local state.
12. **End-to-end test.** Confirm an order in a test tenant and assert: outbox row written once, three deliveries on `order_confirmed`, work orders created once per produced line, receivable open, stock reserved. Then: kill the worker mid-batch and restart (no duplicates, no loss); make one consumer fail (retry, then `dead`, then manual retry succeeds); pause a subscription (no delivery, backlog preserved, resume drains it); replay an event (no duplicate side effects).

## Open questions (verify, do not assume)

1. Does the runtime already have any event, trigger or job primitive? This brief assumes none; check before building.
2. How does the platform authenticate a call from the dispatcher into an app action? The exports use `share_with: [app:<publisher>]`, which assumes an app calls an app.
3. Can an action's transaction write to a platform-owned table, or is the `emits:` route (step 3) the only option?
4. Is Postgres `LISTEN/NOTIFY` available through the tenant connection layer? If not, use polling only.
5. Tenancy: one outbox and dispatcher per tenant, or shared with a tenant column? The apps assume per-tenant schemas (`{schema}`).
6. Transport: this plan uses Postgres only. Move to Redis Streams or NATS JetStream only if measured volume needs it; the outbox stays the source of truth either way.

## Definition of done

- Events are written only inside the publisher's transaction.
- Every non-`planned` subscription in `events.asyncapi.yaml` (11 of 12) is delivered at least once and applied once.
- A failed delivery retries, then lands in `dead`, and can be retried or replayed from the Automations tab.
- Pausing, resuming and replaying work without duplicates.
- The end-to-end test in step 12 passes in CI.
