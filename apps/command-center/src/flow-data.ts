// Placeholder data for automations (no backend for subscription state yet). Event and action names mirror docs/catalog/events.asyncapi.yaml.
import type { Status } from './data';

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

export interface Sub {
  id: string; event: string; publisher: string; consumer: string; action: string; note: string;
  on: boolean; planned?: boolean; ok: number; failed: number; retrying: number; last: string;
}
const s = (id: string, event: string, publisher: string, consumer: string, action: string, note: string, ok: number, failed = 0, retrying = 0, last = 'há 4 min', extra: Partial<Sub> = {}): Sub =>
  ({ id, event, publisher, consumer, action, note, on: true, ok, failed, retrying, last, ...extra });

export const SUBS: Sub[] = [
  s('s1', 'sales.order_confirmed.v1', 'Vendas', 'Estoque', 'reserve_for_order_v1', 'Reserva o estoque das linhas.', 128, 0, 0, 'há 2 min'),
  s('s2', 'sales.order_confirmed.v1', 'Vendas', 'Produção', 'intake_order_v1', 'Cria uma ordem por linha produzida.', 128, 1, 0, 'há 2 min'),
  s('s3', 'sales.order_confirmed.v1', 'Vendas', 'Faturamento', 'open_receivable_v1', 'Abre o recebível do pedido.', 128, 0, 2, 'há 2 min'),
  s('s4', 'sales.order_confirmed.v1', 'Vendas', 'Centro de comando', 'record_order_event_v1', 'Alimenta o funil de pedidos.', 0, 0, 0, 'nunca', { on: false, planned: true }),
  s('s5', 'sales.order_cancelled.v1', 'Vendas', 'Estoque', 'release_order_v1', 'Libera as reservas.', 9, 0, 0, 'há 3 h'),
  s('s6', 'sales.order_cancelled.v1', 'Vendas', 'Produção', 'cancel_for_order_v1', 'Cancela ordens abertas.', 9, 0, 0, 'há 3 h'),
  s('s7', 'sales.order_cancelled.v1', 'Vendas', 'Faturamento', 'void_receivable_v1', 'Anula o recebível.', 9, 0, 0, 'há 3 h'),
  s('s8', 'production.work_order_completed.v1', 'Produção', 'Expedição', 'intake_shipment_v1', 'Cria a remessa quando todas as linhas terminam.', 97, 0, 0, 'há 41 min'),
  s('s9', 'shipping.shipment_dispatched.v1', 'Expedição', 'Vendas', 'mark_shipped_v1', 'Move o pedido para enviado.', 88, 0, 0, 'há 1 h'),
  s('s10', 'shipping.shipment_delivered.v1', 'Expedição', 'Vendas', 'mark_delivered_v1', 'Move o pedido para entregue.', 81, 0, 0, 'há 1 h'),
  s('s11', 'shipping.shipment_delivered.v1', 'Expedição', 'Faturamento', 'release_invoice_v1', 'Libera o faturamento.', 81, 2, 0, 'há 1 h', { on: false }),
  s('s12', 'billing.invoice_paid.v1', 'Faturamento', 'Vendas', 'close_order_v1', 'Encerra o pedido.', 64, 0, 0, 'há 22 min'),
  s('s13', 'billing.order_payment_changed.v1', 'Faturamento', 'Vendas', 'set_order_payment_v1', 'Guarda o total pago do pedido.', 0, 0, 0, 'nunca', { on: false, planned: true }),
];

export function subStatus(x: Sub): { status: Status; label: string } {
  if (x.planned) return { status: 'unknown', label: 'Planejada' };
  if (!x.on) return { status: 'unknown', label: 'Pausada' };
  if (x.failed > 0) return { status: 'critical', label: 'Com falha' };
  if (x.retrying > 0) return { status: 'warning', label: 'Tentando de novo' };
  return { status: 'healthy', label: 'Entregando' };
}

export const FAILURES = [
  { id: 'f1', sub: 's2', order: 'PV-26-0409', reason: 'Produto sem BOM revisada; ordem não criada.', at: 'há 52 min' },
  { id: 'f2', sub: 's11', order: 'PV-26-0392', reason: 'Recebível do pedido não encontrado.', at: 'há 1 h' },
  { id: 'f3', sub: 's11', order: 'PV-26-0386', reason: 'Recebível do pedido não encontrado.', at: 'há 1 h' },
];
