import { t } from '../i18n';
import type { DocLine } from '../components/LinesTable';
import { formatMinor } from './formatMoney';

/** Plain-text body for the order e-mail: core cannot attach the PDF to an action e-mail, so the items go inline. */
export function orderEmailSummary(order: { number: string; customer: string; currency: string; total_minor: number }, lines: DocLine[]): string {
  const rows = lines
    .filter((l) => !(l as { cancelled?: boolean }).cancelled)
    .map((l) => `${l.line_no}. ${l.description || l.product_name || '—'}: ${Number(l.qty)} ${l.uom ?? 'un'} x ${formatMinor(l.unit_price_minor ?? 0, order.currency)} = ${formatMinor(l.line_total_minor ?? 0, order.currency)}`);
  return [`${t('Order {{number}} for {{customer}}.', { number: order.number, customer: order.customer })}`, '', ...rows, '', `${t('Total')}: ${formatMinor(order.total_minor, order.currency)}`].join('\n');
}
