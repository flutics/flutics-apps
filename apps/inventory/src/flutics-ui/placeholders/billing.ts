/** Billing query row shapes — mirror `apps/billing/tests/fixtures/sampleData.ts`. */

export type BillingInvoiceListRow = {
  id: string;
  number: string;
  status: string;
  currency: string;
  total_minor: number;
  issued_at: string;
  client_id: string;
  client_name: string;
  sales_order_id: string;
  sales_order_number: string;
};

export type BillingReceivableRow = {
  id: string;
  invoice_id: string;
  seq: number;
  due_date: string;
  amount_minor: number;
  status: string;
  invoice_number: string;
  currency: string;
  sales_order_number: string;
  client_id: string;
  client_name: string;
  days_past: number;
};

export type BillingClientRow = {
  id: string;
  trade_name: string;
  legal_name: string;
  tax_id?: string;
  email?: string;
  open_balance_minor?: number;
  currency?: string;
};

export type BillingAgingBucket = {
  bucket: string;
  parcelas: number;
  total_minor: number;
  currency: string;
};