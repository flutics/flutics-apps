import { action, query } from '@flutics/sdk';

type PaymentState = { order_id: string; paid_minor: number | string; paid_at: string | null; payments: number };

/** Tells Sales the order's paid total after a payment or a reversal (Sales cannot read Billing, so Billing pushes). */
export async function syncOrderPayment(invoiceId: string): Promise<void> {
  const row = (await query<PaymentState>('order_payment_for_invoice', { invoice_id: invoiceId })).rows[0];
  if (!row) return; // invoice without a sales order
  await action('sales.set_order_payment_v1', { order_id: row.order_id, paid_minor: Number(row.paid_minor), paid_at: row.paid_at ?? '', payments: Number(row.payments) });
}
