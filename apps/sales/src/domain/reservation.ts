import { action, query } from '@flutics/sdk';
import { releaseSourceKey, reservationSourceKey } from './lineStage';

export type AvailabilityRow = {
  order_line_id: string;
  order_number?: string;
  item_id: string;
  qty_required: number;
  short_qty: number;
};

export type ReservePayloadLine = {
  sales_order_line_id: string;
  order_number?: string;
  item_id: string;
  qty: number;
};

/** Short quantity per order line, summed over its materials (from `order_availability`). */
export function shortQtyByLine(rows: { order_line_id: string; short_qty: number }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of rows) if (Number(r.short_qty) > 0) out.set(r.order_line_id, (out.get(r.order_line_id) ?? 0) + Number(r.short_qty));
  return out;
}

export async function loadReservePayload(orderId: string): Promise<ReservePayloadLine[]> {
  const avail = await query<AvailabilityRow>('order_availability', { order_id: orderId });
  return avail.rows
    .filter((r) => r.item_id && Number(r.qty_required) > 0)
    .map((r) => ({
      sales_order_line_id: r.order_line_id,
      order_number: r.order_number,
      item_id: r.item_id,
      qty: Number(r.qty_required),
    }));
}

export function shortQtyTotal(rows: AvailabilityRow[]): number {
  return rows
    .filter((r) => r.item_id && Number(r.qty_required) > 0)
    .reduce((s, r) => s + Number(r.short_qty ?? 0), 0);
}

export function reservationStateFromAvailability(rows: AvailabilityRow[]): 'partial' | 'full' {
  return shortQtyTotal(rows) > 0 ? 'partial' : 'full';
}

export async function resolveReservationState(
  rows: AvailabilityRow[],
): Promise<{ state: 'partial' | 'full' | 'pending'; requireFullBlocked: boolean }> {
  const shortTotal = shortQtyTotal(rows);
  if (shortTotal === 0) return { state: 'full', requireFullBlocked: false };
  const settings = await query<{ require_full_reservation: boolean }>('get_settings');
  const requireFull = Boolean(settings.rows[0]?.require_full_reservation);
  if (requireFull) return { state: 'pending', requireFullBlocked: true };
  return { state: 'partial', requireFullBlocked: false };
}

/**
 * Reserves stock for a confirmed order and records the outcome. Releases first, so
 * running it again after new stock arrives replaces the old reservation.
 */
export async function reserveOrder(orderId: string, revision: number): Promise<string> {
  const payload = await loadReservePayload(orderId);
  if (payload.length === 0) throw new Error('O pedido não tem materiais para reservar.');
  const attempt = crypto.randomUUID();
  await action('inventory.release_order_v1', { sales_order_id: orderId, revision, source_key: releaseSourceKey(orderId, revision, attempt) });
  await action('inventory.reserve_for_order_v1', {
    sales_order_id: orderId,
    revision,
    source_key: reservationSourceKey(orderId, revision, attempt),
    payload,
  });
  const avail = await query<AvailabilityRow>('order_availability', { order_id: orderId });
  const { state, requireFullBlocked } = await resolveReservationState(avail.rows);
  await action('set_reservation_result', { order_id: orderId, reservation_state: state });
  if (requireFullBlocked) return 'Falta material e a política exige reserva completa';
  return state === 'full' ? 'Reserva completa' : 'Reserva parcial: ainda falta material';
}
/**
 * Takes delivered quantity out of stock and consumes the line's reservation.
 * A make line delivers the finished good its work order produced, not the materials it was built from.
 * Quantity with no stock on record is skipped by Inventory, not an error.
 */
export async function issueDelivery(orderId: string, lineId: string, qty: number, clientRef: string): Promise<void> {
  const made = (await query<{ item_id: string | null }>('line_finished_item', { line_id: lineId })).rows[0];
  const line = made
    ? made.item_id ? { sales_order_line_id: lineId, item_id: made.item_id, qty } : undefined // make line with no finished item on record
    : (await loadReservePayload(orderId)).find((l) => l.sales_order_line_id === lineId);
  if (!line) return; // service or free-text line: no stock item
  await action('inventory.issue_for_delivery_v1', {
    sales_order_id: orderId,
    revision: 0, // issue requests are keyed by source_key, not by order revision
    source_key: `dlv:${lineId}:${clientRef}`,
    payload: [{ ...line, qty }],
  });
}
