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
  { id: 's2', event: 'sales.order_confirmed.v1', publisher: 'Vendas', consumer: 'Faturamento', action: 'invoice_order_v1', note: 'Cria as parcelas combinadas no pedido.' },
  { id: 's3', event: 'sales.order_gate_changed.v1', publisher: 'Vendas', consumer: 'Produção', action: 'apply_order_gate_v1', note: 'Segura ou libera as ordens do pedido que aguarda pagamento.' },
  { id: 's4', event: 'sales.order_gate_changed.v1', publisher: 'Vendas', consumer: 'Expedição', action: 'apply_order_gate_v1', note: 'Segura ou libera as remessas do pedido que aguarda pagamento.' },
  { id: 's5', event: 'sales.product_needs_item.v1', publisher: 'Vendas', consumer: 'Estoque', action: 'ensure_item_v1', note: 'Cria o item que falta para um produto do catálogo.' },
  { id: 's6', event: 'shipping.shipment_dispatched.v1', publisher: 'Expedição', consumer: 'Vendas', action: 'apply_shipment_v1', note: 'Move o pedido para enviado quando o despacho cobre todas as linhas.' },
  { id: 's7', event: 'shipping.shipment_delivered.v1', publisher: 'Expedição', consumer: 'Vendas', action: 'apply_shipment_v1', note: 'Registra as entregas da remessa no pedido.' },
  { id: 's8', event: 'sales.delivery_recorded.v1', publisher: 'Vendas', consumer: 'Estoque', action: 'issue_for_delivery_v1', note: 'Baixa o estoque das linhas entregues.' },
  { id: 's9', event: 'sales.reservation_requested.v1', publisher: 'Vendas', consumer: 'Estoque', action: 'replace_reservation_v1', note: 'Substitui as reservas do pedido pela necessidade atual.' },
  { id: 's10', event: 'inventory.order_reserved.v1', publisher: 'Estoque', consumer: 'Vendas', action: 'apply_reservation_v1', note: 'Registra no pedido se a reserva ficou completa ou parcial.' },
  { id: 's11', event: 'sales.order_cancelled.v1', publisher: 'Vendas', consumer: 'Estoque', action: 'release_order_v1', note: 'Libera as reservas do pedido cancelado.' },
  { id: 's12', event: 'sales.work_order_requested.v1', publisher: 'Vendas', consumer: 'Produção', action: 'create_for_line_v1', note: 'Cria a ordem de produção de cada linha make do pedido.' },
  { id: 's13', event: 'sales.order_cancelled.v1', publisher: 'Vendas', consumer: 'Produção', action: 'cancel_for_order_v1', note: 'Cancela as ordens de produção abertas do pedido cancelado.' },
  { id: 's14', event: 'sales.order_cancelled.v1', publisher: 'Vendas', consumer: 'Faturamento', action: 'cancel_for_order_v1', note: 'Anula faturas em aberto do pedido cancelado; a paga fica marcada para nota de crédito.' },
];
