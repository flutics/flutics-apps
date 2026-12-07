import type { Tone } from '../flutics-ui';
export type { Tone };

export const ITEM_KIND: Record<string, string> = {
  raw_material: 'Matéria-prima',
  component: 'Componente',
  semi_finished: 'Semiacabado',
  finished_good: 'Acabado',
  packaging: 'Embalagem',
  consumable: 'Consumível',
};

export const UOMS = ['un', 'kg', 'g', 'm', 'cm', 'l', 'ml', 'cx', 'pç'];

export const SITUATION: Record<string, { label: string; tone: Tone }> = {
  shortage: { label: 'Falta p/ pedidos', tone: 'danger' },
  stockout: { label: 'Sem estoque', tone: 'danger' },
  below_min: { label: 'Abaixo do mínimo', tone: 'warning' },
  ok: { label: 'Normal', tone: 'success' },
};

export const MOVEMENT_KIND: Record<string, { label: string; tone: Tone; sign: 1 | -1 | 0 }> = {
  receipt: { label: 'Entrada', tone: 'success', sign: 1 },
  issue: { label: 'Saída', tone: 'warning', sign: -1 },
  transfer: { label: 'Transferência', tone: 'info', sign: 0 },
  adjustment: { label: 'Ajuste', tone: 'neutral', sign: 0 },
  assembly_consume: { label: 'Consumo na montagem', tone: 'warning', sign: -1 },
  assembly_output: { label: 'Produção na montagem', tone: 'success', sign: 1 },
  ship: { label: 'Expedição', tone: 'primary', sign: -1 },
  count: { label: 'Contagem', tone: 'neutral', sign: 0 },
};

export const DRAFT_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  approved: { label: 'Aprovada', tone: 'info' },
  sent: { label: 'Enviada', tone: 'primary' },
  partially_received: { label: 'Recebida em parte', tone: 'warning' },
  received: { label: 'Recebida', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'danger' },
};

export const DRAFT_ORIGIN: Record<string, string> = {
  auto_alert: 'Automática (alerta)',
  run: 'Reposição',
  manual: 'Manual',
};

export const LINE_REASON: Record<string, { label: string; tone: Tone }> = {
  shortage: { label: 'Falta p/ pedido', tone: 'danger' },
  low_stock: { label: 'Estoque mínimo', tone: 'warning' },
  manual: { label: 'Manual', tone: 'neutral' },
};

export const ALERT_SEVERITY: Record<string, { label: string; tone: Tone }> = {
  shortage: { label: 'Falta p/ pedidos', tone: 'danger' },
  stockout: { label: 'Sem estoque', tone: 'danger' },
  low_stock: { label: 'Abaixo do mínimo', tone: 'warning' },
};

export const ALERT_STATUS: Record<string, string> = {
  open: 'Aberto',
  acknowledged: 'Reconhecido',
  resolved: 'Resolvido',
};

export const ALERT_EVENT_KIND: Record<string, { label: string; tone: Tone }> = {
  opened: { label: 'Alerta aberto', tone: 'warning' },
  retriggered: { label: 'Disparado novamente', tone: 'warning' },
  escalated: { label: 'Agravado', tone: 'danger' },
  draft_line_added: { label: 'Adicionado à minuta', tone: 'primary' },
  acknowledged: { label: 'Reconhecido', tone: 'info' },
  resolved: { label: 'Resolvido', tone: 'success' },
};

export const RESERVATION_STATUS: Record<string, { label: string; tone: Tone }> = {
  active: { label: 'Ativa', tone: 'primary' },
  consumed: { label: 'Consumida', tone: 'success' },
  released: { label: 'Liberada', tone: 'neutral' },
};

export const SUPPLIER_STATUS: Record<string, { label: string; tone: Tone }> = {
  active: { label: 'Ativo', tone: 'success' },
  evaluating: { label: 'Em avaliação', tone: 'warning' },
  inactive: { label: 'Inativo', tone: 'neutral' },
};

export const CONTACT_ROLE: Record<string, string> = {
  sales: 'Comercial',
  finance: 'Financeiro',
  logistics: 'Logística',
  quality: 'Qualidade',
  other: 'Outro',
};

export function formatQty(n: number | string | null | undefined, uom?: string): string {
  if (n == null || n === '') return '—';
  const v = typeof n === 'string' ? Number(n) : n;
  if (!Number.isFinite(v)) return '—';
  const s = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 }).format(v);
  return uom ? `${s} ${uom}` : s;
}

const rtf = new Intl.RelativeTimeFormat('pt-BR', { numeric: 'auto' });

export function relativeTime(iso: unknown, now = Date.now()): string {
  if (!iso) return '—';
  const t = new Date(String(iso)).getTime();
  if (!Number.isFinite(t)) return '—';
  const sec = Math.round((t - now) / 1000);
  const abs = Math.abs(sec);
  if (abs < 45) return 'agora';
  if (abs < 3600) return rtf.format(Math.round(sec / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(sec / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(sec / 86400), 'day');
  return formatDate(iso);
}

export function formatDate(iso: unknown): string {
  if (!iso) return '—';
  const d = new Date(String(iso));
  if (!Number.isFinite(d.getTime())) return '—';
  // A date-only value is parsed as UTC midnight; format it in UTC so it keeps its day west of Greenwich.
  const timeZone = /^\d{4}-\d{2}-\d{2}$/.test(String(iso)) ? 'UTC' : undefined;
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', timeZone }).format(d);
}

export { initials } from '../flutics-ui';

// Server raises a few English messages from triggers; show them in pt-BR.
const ERROR_PT: [RegExp, string][] = [
  [/insufficient stock/i, 'Saldo insuficiente no local de saída.'],
  [/stock reserved/i, 'Saldo reservado para pedidos: libere a reserva antes de dar baixa ou transferir.'],
  [/same location/i, 'Escolha locais de saída e de entrada diferentes.'],
  [/reason required/i, 'Informe o motivo do ajuste ou da contagem.'],
  [/to_location required/i, 'Informe o local de entrada.'],
  [/from_location required/i, 'Informe o local de saída.'],
  [/locations required/i, 'Informe os locais de saída e de entrada.'],
  [/location required/i, 'Informe o local.'],
  [/rate limit|too many/i, 'Muitas solicitações. Aguarde alguns segundos.'],
  [/forbidden|permission|not allowed|not permitted|row-level security/i, 'Você não tem permissão para esta ação.'],
  [/^Request failed/i, 'Não foi possível concluir. Tente novamente.'],
];

export function friendlyError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  for (const [re, pt] of ERROR_PT) if (re.test(msg)) return pt;
  return msg || 'Não foi possível concluir. Tente novamente.';
}

const ON_ORDER = ['sent', 'partially_received'];

/** An order already sent to the supplier whose expected date has passed. Dates are yyyy-mm-dd, so string order is date order. */
export function isLateOrder(status: unknown, expectedOn: unknown, today: string): boolean {
  return ON_ORDER.includes(String(status)) && typeof expectedOn === 'string' && expectedOn.slice(0, 10) < today;
}
