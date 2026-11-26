/** Sales query row shapes — mirror `apps/sales/tests/fixtures/sampleData.ts`. */

export type SalesOrderListRow = {
  id: string;
  number: string;
  status: string;
  reservation_state: string;
  promised_date: string | null;
  total_minor: number;
  currency: string;
  confirmed_at: string | null;
  trade_name: string;
  legal_name: string;
  account_id: string;
};

export type SalesOrderLineRow = {
  id: string;
  order_id: string;
  line_no: number;
  product_id?: string;
  product_code: string;
  product_name: string;
  description?: string;
  qty: number;
  uom: string;
  unit_price_minor?: number;
  discount_bp?: number;
  line_total_minor?: number;
  promised_date?: string | null;
  delivered_qty: number;
  cancelled: boolean;
  bom_revision?: number;
};

export type SalesAccountRow = {
  id: string;
  trade_name: string;
  legal_name: string;
  segment?: string;
  city?: string;
  owner_name?: string;
};

export type SalesPipelineOppRow = {
  id: string;
  name: string;
  stage: string;
  amount_minor: number;
  currency: string;
  account_name: string;
  expected_close?: string | null;
};