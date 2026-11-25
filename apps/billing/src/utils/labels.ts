import dayjs from 'dayjs';
import 'dayjs/locale/pt-br';

dayjs.locale('pt-br');

export function formatDatePt(iso: string | null | undefined, locale = 'pt-BR'): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(iso));
}

const INVOICE_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: 'Rascunho', color: 'default' },
  issued: { label: 'Emitida', color: 'blue' },
  partial: { label: 'Parcial', color: 'gold' },
  paid: { label: 'Paga', color: 'green' },
  void: { label: 'Anulada', color: 'red' },
};

const INST_STATUS: Record<string, { label: string; color: string }> = {
  open: { label: 'Em aberto', color: 'blue' },
  paid: { label: 'Paga', color: 'green' },
  overdue: { label: 'Vencida', color: 'red' },
  void: { label: 'Anulada', color: 'default' },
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
  return INVOICE_STATUS[status] ?? { label: status, color: 'default' };
}

export function installmentStatusMeta(status: string) {
  return INST_STATUS[status] ?? { label: status, color: 'default' };
}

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