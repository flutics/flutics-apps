# Events between apps

App events need core 1.8.10 or later (`docs/app-events.md` in `flutics/flutics`); an older server rejects `subscribes:` with HTTP 422. Apps declare `emits:` on actions and `subscribes:` at the top level. `events.asyncapi.yaml` is the catalog; the command-center catalog test checks it against the manifests.

| Event | Published by | When |
| --- | --- | --- |
| `sales.order_confirmed.v1` | `confirm_order` | an order is confirmed |
| `sales.order_cancelled.v1` | `cancel_order` | a previously confirmed order is cancelled |
| `production.work_order_completed.v1` | `move_work_order` | no work order of the sales order is left open |
| `shipping.shipment_dispatched.v1` | `dispatch_shipment`, `move_shipment`, `report_tracking_v1` | a shipment of a sales order leaves |
| `shipping.shipment_delivered.v1` | `move_shipment`, `report_tracking_v1` | it is delivered |
| `billing.invoice_paid.v1` | `record_payment` | every order line is invoiced and every invoice is paid |

The sales order id is the `correlation_id` of every event.

## Known limits

- Stock reservation is not subscribed: Sales reserves synchronously on confirm, and a second, event-driven reservation would double it.
- Revising a confirmed order publishes nothing.
- Only products with make policy `make` and no finished-good item create work orders, so an order without them gets no shipment automatically.
- An order paid in full before it ships cannot close yet: `close_order_v1` refuses it, the delivery ends `dead` and can be retried after delivery.
- Orders confirmed before these events existed have no receivable: cancelling one leaves a `dead` delivery in Billing. Their work orders and shipments carry no order id and publish nothing.
- A subscription only receives events published after it exists. The first publish brings publishers up a few seconds before some consumers; orders confirmed in that gap get no reaction.
- Cancelling blocks dispatch of a shipment; a shipment already on the road is not recalled.
- Each event fires once per order or shipment (`dedupe_key`); reopening and finishing again publishes nothing.

## Try it

With demo data loaded, confirm the draft order of Studio Vereda in Vendas (one resold line and one made-to-order line), then finish its work order in Produção and move the shipment to in transit and delivered. Each step is the next app reacting: Faturamento opens the receivable, Produção creates the work order, Expedição creates the shipment, and Vendas moves the order to shipped and delivered.

The Command center lists the declared subscriptions. Delivery counters, retries and dead letters come from `GET /api/v1/w/{ws}/apps/{slug}/app-events`, which needs an app token of a user with `workspaces:update`; an app cannot call it, so they are not shown there.

External sources are covered in [automations.md](automations.md).
