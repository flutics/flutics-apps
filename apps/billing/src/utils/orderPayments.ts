import { action, query } from '@flutics/sdk';

type PaymentState = { order_id: string; paid_minor: number | string; paid_at: string | null; payments: number };

const push = (r: PaymentState) =>
  action('sales.set_order_payment_v1', { order_id: r.order_id, paid_minor: Number(r.paid_minor), paid_at: r.paid_at ?? '', payments: Number(r.payments) });

/** Tells Sales the order's paid total after a payment or a reversal (Sales cannot read Billing, so Billing pushes). */
export async function syncOrderPayment(invoiceId: string): Promise<void> {
  const row = (await query<PaymentState>('order_payment_for_invoice', { invoice_id: invoiceId })).rows[0];
  if (row) await push(row); // no row: invoice without a sales order
}

/** Re-sends every order's paid total once per browser session; covers orders paid before Sales kept its own copy. */
// shortcut: the first 1000 orders only and one call per order; page it or move it to a server job when there are more.
export async function syncAllOrderPayments(): Promise<void> {
  const key = 'billing:payments-synced';
  if (sessionStorage.getItem(key)) return;
  for (const r of (await query<PaymentState>('order_payment_states', {})).rows) await push(r);
  sessionStorage.setItem(key, '1');
}
