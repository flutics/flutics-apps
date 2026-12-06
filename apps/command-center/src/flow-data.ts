// The order-to-cash stages and the subscriptions the app manifests declare. Names mirror docs/catalog/events.asyncapi.yaml (tests keep them in sync).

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

export interface Sub { id: string; event: string; publisher: string; consumer: string; action: string; note: string; planned?: boolean }
const s = (id: string, event: string, publisher: string, consumer: string, action: string, note: string, planned = false): Sub =>
  ({ id, event, publisher, consumer, action, note, ...(planned && { planned }) });

export const SUBS: Sub[] = [
  s('s1', 'sales.order_confirmed.v1', 'Vendas', 'Estoque', 'reserve_for_order_v1', 'Vendas já reserva o estoque ao confirmar.', true),
  s('s2', 'sales.order_confirmed.v1', 'Vendas', 'Produção', 'intake_order_v1', 'Cria uma ordem por linha produzida.'),
  s('s3', 'sales.order_confirmed.v1', 'Vendas', 'Faturamento', 'open_receivable_v1', 'Abre o recebível do pedido.'),
  s('s4', 'sales.order_confirmed.v1', 'Vendas', 'Centro de comando', 'record_order_event_v1', 'Alimenta o funil de pedidos.', true),
  s('s5', 'sales.order_cancelled.v1', 'Vendas', 'Estoque', 'release_order_v1', 'Libera as reservas.'),
  s('s6', 'sales.order_cancelled.v1', 'Vendas', 'Produção', 'cancel_for_order_v1', 'Cancela ordens abertas.'),
  s('s7', 'sales.order_cancelled.v1', 'Vendas', 'Faturamento', 'void_receivable_v1', 'Anula o recebível.'),
  s('s13', 'sales.order_cancelled.v1', 'Vendas', 'Expedição', 'cancel_for_order_v1', 'Bloqueia o despacho.'),
  s('s8', 'production.work_order_completed.v1', 'Produção', 'Expedição', 'intake_shipment_v1', 'Cria a remessa quando todas as linhas terminam.'),
  s('s9', 'shipping.shipment_dispatched.v1', 'Expedição', 'Vendas', 'mark_shipped_v1', 'Move o pedido para enviado.'),
  s('s10', 'shipping.shipment_delivered.v1', 'Expedição', 'Vendas', 'mark_delivered_v1', 'Move o pedido para entregue.'),
  s('s11', 'shipping.shipment_delivered.v1', 'Expedição', 'Faturamento', 'release_invoice_v1', 'Libera o faturamento.'),
  s('s12', 'billing.invoice_paid.v1', 'Faturamento', 'Vendas', 'close_order_v1', 'Encerra o pedido.'),
];
