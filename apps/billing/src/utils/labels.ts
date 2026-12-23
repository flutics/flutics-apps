import type { Tone } from '../flutics-ui';

export const todaySaoPaulo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export function formatDatePt(iso: string | null | undefined, locale = 'pt-BR'): string {
  if (!iso) return '—';
  // A bare date is a calendar day: formatting it in local time would show the day before.
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', ...(iso.length === 10 ? { timeZone: 'UTC' } : null) }).format(new Date(iso));
}

const INVOICE_STATUS: Record<string, { label: string; tone: Tone }> = {
  draft: { label: 'Rascunho', tone: 'neutral' },
  issued: { label: 'Emitida', tone: 'info' },
  partial: { label: 'Parcial', tone: 'warning' },
  paid: { label: 'Paga', tone: 'success' },
  void: { label: 'Anulada', tone: 'danger' },
};

const INST_STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: 'Em aberto', tone: 'info' },
  paid: { label: 'Paga', tone: 'success' },
  overdue: { label: 'Vencida', tone: 'danger' },
  void: { label: 'Anulada', tone: 'neutral' },
};

const PAY_METHOD: Record<string, string> = {
  pix: 'Pix',
  boleto: 'Boleto',
  transfer: 'Transferência',
  card: 'Cartão',
  cash: 'Dinheiro',
  other: 'Outro',
};

export function invoiceStatusMeta(status: string) {
  return INVOICE_STATUS[status] ?? { label: status, tone: 'neutral' as Tone };
}

export function installmentStatusMeta(status: string) {
  return INST_STATUS[status] ?? { label: status, tone: 'neutral' as Tone };
}

export const invoiceStatusOptions = ['issued', 'partial', 'paid', 'void'].map((value) => ({ value, label: INVOICE_STATUS[value].label }));
export const paymentMethodOptions = Object.entries(PAY_METHOD).map(([value, label]) => ({ value, label }));

export function paymentMethodLabel(method: string) {
  return PAY_METHOD[method] ?? method;
}

export const AGING_LABELS: Record<string, string> = {
  a_vencer: 'A vencer',
  '1_30': '1–30 dias',
  '31_60': '31–60 dias',
  '61_90': '61–90 dias',
  '90_plus': '90+ dias',
};
export function formatDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
  } catch {
    return iso;
  }
}
