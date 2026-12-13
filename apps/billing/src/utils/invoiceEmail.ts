import { formatMinor } from './formatMoney';

type Line = { line_no: number; description: string | null; product_code: string | null; qty: number; unit_price_minor: number; line_total_minor: number };

/** Plain-text body for the invoice e-mail: core cannot attach the PDF to an action e-mail, so the items go inline. */
export function invoiceEmailSummary(inv: { number: string; client_name: string; currency: string; total_minor: number; balance_minor: number }, lines: Line[]): string {
  const rows = lines.map((l) => `${l.line_no}. ${l.description || l.product_code || '—'}: ${Number(l.qty)} x ${formatMinor(l.unit_price_minor, inv.currency)} = ${formatMinor(l.line_total_minor, inv.currency)}`);
  return [`Fatura ${inv.number} para ${inv.client_name}.`, '', ...rows, '', `Total: ${formatMinor(inv.total_minor, inv.currency)}`, `Em aberto: ${formatMinor(inv.balance_minor, inv.currency)}`].join('\n');
}
