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

export function reservationStateFromAvailability(rows: AvailabilityRow[]): 'partial' | 'full' {
  const shortTotal = rows
    .filter((r) => r.item_id && Number(r.qty_required) > 0)
    .reduce((s, r) => s + Number(r.short_qty ?? 0), 0);
  return shortTotal > 0 ? 'partial' : 'full';
}

export { reservationSourceKey };