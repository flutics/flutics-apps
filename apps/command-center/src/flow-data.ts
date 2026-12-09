// The order-to-cash stages and the subscriptions the app manifests declare.

export const STAGES = [
  { key: 'confirmed', label: 'Confirmado', node: 'confirm', app: 'Vendas' },
  { key: 'production', label: 'Em produção', node: 'produce', app: 'Produção' },
  { key: 'shipping', label: 'Em expedição', node: 'ship', app: 'Expedição' },
  { key: 'billing', label: 'Faturamento', node: 'invoice', app: 'Faturamento' },
  { key: 'closed', label: 'Encerrado', node: 'close', app: 'Vendas' },
] as const;
export type StageKey = (typeof STAGES)[number]['key'];

/** Event published when an order leaves a stage, from the catalog. */
export const LEAVE_EVENT: Record<StageKey, string | null> = {
  confirmed: 'sales.order_confirmed.v1',
  production: 'production.work_order_completed.v1',
  shipping: 'shipping.shipment_delivered.v1',
  billing: 'billing.invoice_paid.v1',
  closed: null,
};

/** Subscriptions the app manifests declare (`subscribes:`); the catalog test keeps this list equal to them. */
export interface Sub { id: string; event: string; publisher: string; consumer: string; action: string; note: string }

export const SUBS: Sub[] = [
  { id: 's1', event: 'billing.order_payment_changed.v1', publisher: 'Faturamento', consumer: 'Vendas', action: 'set_order_payment_v1', note: 'Guarda o total pago do pedido.' },
];
