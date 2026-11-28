export type LineStage =
  | 'rascunho'
  | 'pedido'
  | 'pecas_reservadas'
  | 'em_montagem'
  | 'em_estoque'
  | 'em_expedicao'
  | 'entregue';

export type LineStageInput = {
  orderStatus: string;
  qty: number;
  deliveredQty: number;
  makePolicy: string;
  reservedCompleteAt: string | null;
  assemblyStartedAt: string | null;
  finishedQty: number;
  shippedQty: number;
};

/** Mirrors SQL in query `line_status` (6 visible stages + rascunho). */
export function deriveLineStage(input: LineStageInput): LineStage {
  const { orderStatus, qty, deliveredQty, makePolicy } = input;
  if (deliveredQty >= qty) return 'entregue';
  if (input.shippedQty > 0) return 'em_expedicao';
  if (input.finishedQty >= qty) return 'em_estoque';
  if (input.assemblyStartedAt && makePolicy === 'make') return 'em_montagem';
  if (input.reservedCompleteAt) return 'pecas_reservadas';
  if (['confirmed', 'in_fulfillment', 'shipped', 'delivered', 'closed'].includes(orderStatus)) return 'pedido';
  return 'rascunho';
}

/** Inventory processes each source key once, so a retry needs a fresh `attempt`. */
export function reservationSourceKey(orderId: string, revision: number, attempt?: string): string {
  return ['res', orderId, revision, attempt].filter((p) => p != null).join(':');
}

export function releaseSourceKey(orderId: string, revision: number, attempt?: string): string {
  return ['rel', orderId, revision, attempt].filter((p) => p != null).join(':');
}