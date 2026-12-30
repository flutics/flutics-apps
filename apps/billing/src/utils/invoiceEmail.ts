import { t } from '../i18n';
import { formatMinor } from './formatMoney';

type Line = { line_no: number; description: string | null; product_code: string | null; qty: number; unit_price_minor: number; line_total_minor: number };

/** Maps send failures to user-facing pt-BR messages; skip audit log when nothing was queued. */
export function invoiceEmailSendFailure(err: unknown): { message: string; logFailure: boolean } {
  const e = err as { status?: number; code?: string; message?: string } | null;
  const raw = e?.message ?? (err instanceof Error ? err.message : String(err));
  const lower = raw.toLowerCase();
  if (e?.status === 503 || e?.code === 'email_from_unconfigured' || lower.includes('email from address is not configured')) {
    return { message: t('Configure an email sender in the cell to send invoices and reminders'), logFailure: false };
  }
  if (e?.status === 429) {
    return { message: t('Too many sends in a short time. Wait a minute and try again.'), logFailure: false };
  }
  // Refusals by the action's own assertions mean nothing was sent, so they are not e-mail failures.
  if (['ALREADY_REMINDED', 'NOT_OVERDUE', 'BAD_RECIPIENT', 'REMINDER_FAILED'].includes(e?.code ?? '')) return { message: raw, logFailure: false };
  return { message: raw, logFailure: true };
}

/** Plain-text body for the invoice e-mail: core cannot attach the PDF to an action e-mail, so the items go inline. */
export function invoiceEmailSummary(inv: { number: string; client_name: string; currency: string; total_minor: number; balance_minor: number }, lines: Line[]): string {
  const rows = lines.map((l) => `${l.line_no}. ${l.description || l.product_code || '—'}: ${Number(l.qty)} x ${formatMinor(l.unit_price_minor, inv.currency)} = ${formatMinor(l.line_total_minor, inv.currency)}`);
  return [t('Invoice {{number}} for {{client}}.', { number: inv.number, client: inv.client_name }), '', ...rows, '', `${t('Total')}: ${formatMinor(inv.total_minor, inv.currency)}`, `${t('Open')}: ${formatMinor(inv.balance_minor, inv.currency)}`].join('\n');
}
