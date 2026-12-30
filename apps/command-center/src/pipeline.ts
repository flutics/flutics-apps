// Order pipeline derived from the `order_pipeline` query (sales orders plus production and shipping progress).
import { t } from './i18n';
import type { StageKey } from './flow-data';

export interface PipelineRow {
  id: string; number: string; customer: string; status: string; total_minor: number | string; currency: string;
  promised_date: string | null; confirmed_at: string | null; updated_at: string | null;
  production_visible: boolean; work_orders: number | string | null; work_orders_done: number | string | null;
  shipping_visible: boolean; shipments: number | string | null; shipments_delivered: number | string | null;
  shipment_stage: string | null; shipment_issue: string | null; payment_hold: boolean;
}
export interface Order { id: string; number: string; customer: string; value: number; stage: StageKey; days: number; stuck?: string }

const n = (v: number | string | null) => Number(v ?? 0);

/** Where the order sits in the funnel. Shipment counts only refine `in_fulfillment` when visible to the user. */
export function stageOf(r: PipelineRow): StageKey {
  if (r.status === 'closed') return 'closed';
  if (r.status === 'delivered') return 'billing';
  if (r.status === 'shipped') return 'shipping';
  // Heuristic: an order in fulfillment is in shipping once it has shipments still undelivered, otherwise in production.
  if (r.status === 'in_fulfillment') {
    const shipped = n(r.shipments);
    return shipped > 0 && n(r.shipments_delivered) < shipped ? 'shipping' : 'production';
  }
  return 'confirmed';
}

export function toOrder(r: PipelineRow, now = Date.now()): Order {
  const since = Date.parse(r.updated_at ?? r.confirmed_at ?? '');
  return {
    id: r.id, number: r.number, customer: r.customer ?? '', value: n(r.total_minor), stage: stageOf(r),
    days: Number.isFinite(since) ? Math.max(0, Math.floor((now - since) / 86_400_000)) : 0,
    stuck: r.payment_hold ? t('Awaiting payment') : r.shipment_issue ?? undefined,
  };
}
