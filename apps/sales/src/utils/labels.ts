import type { Tone } from '../flutics-ui';
export type LineStage =
  | 'rascunho'
  | 'pedido'
  | 'pecas_reservadas'
  | 'em_montagem'
  | 'em_estoque'
  | 'em_expedicao'
  | 'entregue';

export const LINE_STAGE_LABEL: Record<string, string> = {
  rascunho: 'Rascunho',
  pedido: 'Pedido',
  pecas_reservadas: 'Peças reservadas',
  em_montagem: 'Em montagem',
  em_estoque: 'Em estoque',
  em_expedicao: 'Em expedição',
  entregue: 'Entregue',
};

export const LINE_STAGE_COLOR: Record<string, string> = {
  rascunho: 'default',
  pedido: 'blue',
  pecas_reservadas: 'cyan',
  em_montagem: 'gold',
  em_estoque: 'green',
  em_expedicao: 'purple',
  entregue: 'success',
};

export const LINE_STAGE_ORDER: LineStage[] = [
  'pedido',
  'pecas_reservadas',
  'em_montagem',
  'em_estoque',
  'em_expedicao',
  'entregue',
];

export const ORDER_STATUS_LABEL: Record<string, string> = {
  draft: 'Rascunho',
  confirmed: 'Confirmado',
  in_fulfillment: 'Em atendimento',
  shipped: 'Expedido',
  delivered: 'Entregue',
  closed: 'Encerrado',
  cancelled: 'Cancelado',
};

export const RESERVATION_LABEL: Record<string, string> = {
  none: 'Sem reserva',
  pending: 'Pendente',
  partial: 'Parcial',
  full: 'Completa',
};

export const QUOTE_STATUS_LABEL: Record<string, string> = {
  draft: 'Rascunho',
  sent: 'Enviado',
  accepted: 'Aceito',
  declined: 'Recusado',
  revised: 'Revisado',
  expired: 'Expirado',
};

export const PIPELINE_STAGE_LABEL: Record<string, string> = {
  lead: 'Lead',
  qualified: 'Qualificado',
  proposal: 'Proposta',
  negotiation: 'Negociação',
  won: 'Ganho',
  lost: 'Perdido',
};

export const PIPELINE_STAGES = ['lead', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;

export const PIPELINE_STAGE_TONE: Record<string, Tone> = {
  lead: 'neutral',
  qualified: 'info',
  proposal: 'primary',
  negotiation: 'warning',
  won: 'success',
  lost: 'danger',
};

export const ADDRESS_KIND_LABEL: Record<string, string> = { billing: 'Cobrança', shipping: 'Entrega' };

export const CONVERSATION_STATUS_LABEL: Record<string, string> = {
  open: 'Aberta',
  pending: 'Aguardando cliente',
  snoozed: 'Adiada',
  closed: 'Encerrada',
};

export const SLA_LABEL: Record<string, { label: string; tone: Tone }> = {
  ok: { label: 'No prazo', tone: 'success' },
  warning: { label: 'Prazo perto do fim', tone: 'warning' },
  breached: { label: 'Prazo estourado', tone: 'danger' },
};

export const ORDER_STATUS_TONE: Record<string, Tone> = {
  draft: 'neutral',
  confirmed: 'info',
  in_fulfillment: 'primary',
  shipped: 'primary',
  delivered: 'success',
  closed: 'neutral',
  cancelled: 'danger',
};

export const QUOTE_STATUS_TONE: Record<string, Tone> = { draft: 'neutral', sent: 'info', accepted: 'success', declined: 'danger', revised: 'neutral', expired: 'warning' };

export const SOURCE_LABEL: Record<string, string> = {
  inbox: 'Inbox',
  web: 'Site',
  referral: 'Indicação',
  visit: 'Visita',
  trade_show: 'Feira',
  other: 'Outra',
};

export const MAKE_POLICY_LABEL: Record<string, string> = { make: 'Fabricado', buy: 'Comprado', resell: 'Revenda' };

export const EVENT_LABEL: Record<string, string> = {
  created: 'Pedido criado',
  confirmed: 'Pedido confirmado',
  revised: 'Pedido revisado',
  reservation_requested: 'Reserva solicitada',
  reservation_result: 'Reserva atualizada',
  delivered: 'Entrega registrada',
  cancelled: 'Pedido cancelado',
  note: 'Nota',
};

export const options = (labels: Record<string, string>) => Object.entries(labels).map(([value, label]) => ({ value, label }));

export const ACTIVITY_KIND_LABEL: Record<string, string> = {
  call: 'Ligação',
  visit: 'Visita',
  email: 'E-mail',
  note: 'Nota',
  task: 'Tarefa',
};

export const CONTACT_ROLE_LABEL: Record<string, string> = {
  buyer: 'Comprador',
  architect: 'Arquiteto',
  finance: 'Financeiro',
  site: 'Obra',
  other: 'Outro',
};

export const SEGMENT_LABEL: Record<string, string> = {
  architect: 'Arquitetura',
  distributor: 'Distribuidor',
  contractor: 'Construtora',
  retail: 'Varejo',
  end_customer: 'Cliente final',
  wholesale: 'Atacado',
  food_service: 'Alimentação',
  services: 'Serviços',
  industry: 'Indústria',
  public_sector: 'Setor público',
  other: 'Outro',
};

export const ACCOUNT_STATUS_LABEL: Record<string, string> = {
  prospect: 'Prospect',
  active: 'Ativo',
  inactive: 'Inativo',
};

export const PRODUCT_STATUS_LABEL: Record<string, string> = {
  active: 'Ativo',
  discontinued: 'Descontinuado',
  draft: 'Rascunho',
};

export function formatQty(qty: number | null | undefined, uom?: string): string {
  if (qty == null) return '—';
  const n = Number(qty);
  if (!Number.isFinite(n)) return '—';
  const s = n.toLocaleString('pt-BR', { maximumFractionDigits: 4 });
  return uom ? `${s} ${uom}` : s;
}

export function formatInstagram(handle: string | null | undefined): string {
  if (!handle) return '—';
  const h = handle.trim().replace(/^@+/, '');
  return h ? `@${h}` : '—';
}

export function formatDatePt(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    // A bare date is a calendar day: format it in UTC so it does not show the day before.
    return new Date(iso).toLocaleDateString('pt-BR', iso.length === 10 ? { timeZone: 'UTC' } : undefined);
  } catch {
    return iso;
  }
}

const TZ = 'America/Sao_Paulo';

export function formatDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    const d = new Date(iso);
    const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: TZ });
    const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
    return `${date} ${time}`;
  } catch {
    return iso;
  }
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: TZ });
  } catch {
    return iso;
  }
}

export const MOVEMENT_KIND_LABEL: Record<string, string> = {
  receipt: 'Recebimento',
  issue: 'Saída',
  transfer: 'Transferência',
  adjustment: 'Ajuste',
  assembly_consume: 'Montagem · consumo',
  assembly_output: 'Montagem · saída',
  ship: 'Expedição',
  count: 'Contagem',
  reserve: 'Reserva',
};
export const LOST_REASON_LABEL: Record<string, string> = {
  price: 'Preço acima do esperado',
  competitor: 'Fechou com concorrente',
  no_response: 'Cliente parou de responder',
  cancelled: 'Projeto cancelado ou adiado',
  other: 'Outro motivo',
};
