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
export function buildDunningMessage(clientName: string, items: DunningItem[], companyName?: string | null, locale = 'pt-BR'): string {
  const total = items.reduce((sum, item) => sum + Number(item.amount_minor || 0), 0);
  const currency = items[0]?.currency ?? 'BRL';
  const lines = items.map(
    (item) =>
      `- Fatura ${item.invoice_number}, parcela ${item.seq}: ${formatMinor(item.amount_minor, item.currency, locale)} vencida em ${formatDatePt(item.due_date, locale)} (${item.days_past} dia${item.days_past === 1 ? '' : 's'}).`,
  );
  const who = companyName?.trim() ? ` ${companyName.trim()}` : '';
  return [
    `Olá, ${clientName}.`,
    `Identificamos ${items.length} parcela(s) em atraso, totalizando ${formatMinor(total, currency, locale)}:`,
    ...lines,
    'Se o pagamento já foi feito, desconsidere este aviso. Qualquer dúvida, estamos à disposição.',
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
