import { t } from '../i18n';
import { currentLocale } from '../flutics-ui';
import { formatMinor } from './formatMoney';
import { formatDatePt } from './labels';

export type DunningItem = {
  invoice_number: string;
  seq: number;
  due_date: string;
  amount_minor: number;
  currency: string;
  days_past: number;
};

/** Plain-text reminder a finance person can paste into WhatsApp or e-mail. */
export function buildDunningMessage(clientName: string, items: DunningItem[], companyName?: string | null, locale = currentLocale()): string {
  const total = items.reduce((sum, item) => sum + Number(item.amount_minor || 0), 0);
  const currency = items[0]?.currency ?? 'BRL';
  const lines = items.map(
    (item) =>
      item.days_past === 1
        ? t('- Invoice {{number}}, installment {{seq}}: {{amount}} overdue on {{date}} ({{days}} day).', { number: item.invoice_number, seq: item.seq, amount: formatMinor(item.amount_minor, item.currency, locale), date: formatDatePt(item.due_date, locale), days: item.days_past }, locale)
        : t('- Invoice {{number}}, installment {{seq}}: {{amount}} overdue on {{date}} ({{days}} days).', { number: item.invoice_number, seq: item.seq, amount: formatMinor(item.amount_minor, item.currency, locale), date: formatDatePt(item.due_date, locale), days: item.days_past }, locale),
  );
  const who = companyName?.trim() ? ` ${companyName.trim()}` : '';
  return [
    t('Hello, {{name}}.', { name: clientName }, locale),
    t('We identified {{n}} overdue installment(s), totaling {{amount}}:', { n: items.length, amount: formatMinor(total, currency, locale) }, locale),
    ...lines,
    t('If payment has already been made, please disregard this warning. If you have any questions, we are at your disposal.', undefined, locale),
    who.trim(),
  ]
    .filter((part) => part !== '')
    .join('\n');
}

/** wa.me link; local 10/11-digit numbers get the Brazil country code. */
export function whatsappHref(phone: string | null | undefined, message: string): string | null {
  const digits = String(phone ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const international = digits.length === 10 || digits.length === 11 ? `55${digits}` : digits;
  return `https://wa.me/${international}?text=${encodeURIComponent(message)}`;
}
