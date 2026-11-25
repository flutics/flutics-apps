import { query } from '@flutics/sdk';
import { reservationSourceKey } from './lineStage';

export type AvailabilityRow = {
  order_line_id: string;
  item_id: string;
  qty_required: number;
  short_qty: number;
};

export type ReservePayloadLine = {
  sales_order_line_id: string;
  item_id: string;
  qty: number;
};

export async function loadReservePayload(orderId: string): Promise<ReservePayloadLine[]> {
  const avail = await query<AvailabilityRow>('order_availability', { order_id: orderId });
  return avail.rows
    .filter((r) => r.item_id && Number(r.qty_required) > 0)
    .map((r) => ({
      sales_order_line_id: r.order_line_id,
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

export { reservationSourceKey };