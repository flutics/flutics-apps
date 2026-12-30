import '../i18n';
import type { Tone } from '../flutics-ui';
import { currentLocale, localized, localizedMeta } from '../flutics-ui';

export const todaySaoPaulo = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

export function formatDatePt(iso: string | null | undefined, locale: string = currentLocale()): string {
  if (!iso) return '—';
  // A bare date is a calendar day: formatting it in local time would show the day before.
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', ...(iso.length === 10 ? { timeZone: 'UTC' } : null) }).format(new Date(iso));
}

const INVOICE_STATUS: Record<string, { label: string; tone: Tone }> = localizedMeta({
  draft: { label: 'Draft', tone: 'neutral' },
  issued: { label: 'Issued', tone: 'info' },
  partial: { label: 'Partial', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  void: { label: 'Void', tone: 'danger' },
});

const INST_STATUS: Record<string, { label: string; tone: Tone }> = localizedMeta({
  open: { label: 'Open', tone: 'info' },
  paid: { label: 'Paid', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
  void: { label: 'Void', tone: 'neutral' },
});

const PAY_METHOD: Record<string, string> = localized({
  pix: 'Pix',
  boleto: 'Boleto',
  transfer: 'Transfer',
  card: 'Card',
  cash: 'Cash',
  other: 'Other',
});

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

export const AGING_LABELS: Record<string, string> = localized({
  a_vencer: 'Due soon',
  '1_30': '1–30 days',
  '31_60': '31–60 days',
  '61_90': '61–90 days',
  '90_plus': '90+ days',
});
export function formatDateTimeShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat(currentLocale(), { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(new Date(iso));
  } catch {
    return iso;
  }
}
