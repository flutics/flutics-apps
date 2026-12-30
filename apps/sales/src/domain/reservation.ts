import { t } from '../i18n';
import { action, query } from '@flutics/sdk';

/** Short quantity per order line, summed over its materials (from `order_availability`). */
export function shortQtyByLine(rows: { order_line_id: string; short_qty: number }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) if (Number(r.short_qty) > 0) out.set(r.order_line_id, (out.get(r.order_line_id) ?? 0) + Number(r.short_qty));
  return out;
}

/** Asks Sales to reserve the order's stock; the Inventory event applies the result asynchronously. */
export async function reserveOrder(orderId: string): Promise<string> {
  await action('reserve_order', { order_id: orderId });
  return waitForReservation(orderId, t('Reservation requested'));
}

/** Polls the order until the reservation leaves `pending`, or gives up after about 10 s. */
export async function waitForReservation(orderId: string, fallback: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const res = await query<{ reservation_state: string }>('order_detail', { order_id: orderId });
    const state = res.rows[0]?.reservation_state;
    if (state === 'full') return t('Full reservation');
    if (state === 'partial') return t('Partial reservation: still missing material');
    if (state === 'none') return fallback;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  return fallback;
}
