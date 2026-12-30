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

// CRM shapes follow the sales tables in the v1 data model; *_name fields are joined display columns.

export type SalesAccountRow = {
  id: string;
  kind: 'company' | 'person';
  legal_name: string;
  trade_name: string | null;
  tax_id_type: 'cnpj' | 'cpf' | 'ein' | 'vat' | 'other' | 'none';
  tax_id: string | null;
  country: string;
  segment: 'architect' | 'distributor' | 'contractor' | 'retail' | 'end_customer' | 'wholesale' | 'food_service' | 'services' | 'industry' | 'public_sector' | 'other';
  status: 'prospect' | 'active' | 'inactive';
  payment_terms: string | null;
  owner_name: string | null;
  city?: string | null;
};

export type SalesContactRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  instagram_handle: string | null;
  facebook_id: string | null;
  whatsapp: string | null;
  owner_name: string | null;
  marketing_opt_in: boolean;
};

/** `account_contacts`: one person can hold different roles at several companies. */
export type SalesAccountContactRow = {
  account_id: string;
  account_name: string;
  contact_id: string;
  contact_name: string;
  role: 'buyer' | 'architect' | 'finance' | 'site' | 'other';
  is_primary: boolean;
};

export type SalesOpportunityStage = 'lead' | 'qualified' | 'proposal' | 'negotiation' | 'won' | 'lost';

export type SalesPipelineOppRow = {
  id: string;
  title: string;
  stage: SalesOpportunityStage;
  value_minor: number;
  currency: string;
  probability: number;
  expected_close: string | null;
  source: 'inbox' | 'web' | 'referral' | 'visit' | 'trade_show' | 'other';
  account_id: string | null;
  account_name: string | null;
  contact_id: string | null;
  contact_name: string | null;
  owner_name: string | null;
  /** Latest quote (columns of the `pipeline` query); quote_expired = valid_until < current_date → "Vencido". */
  quote_number: string | null;
  valid_until: string | null;
  quote_expired: boolean;
  stage_changed_at: string;
  lost_reason: string | null;
  /** Cross-app link; channel and "Aguardando resposta" come from inbox.conversations_v1. */
  inbox_conversation_id: string | null;
  inbox_channel_kind: 'instagram' | 'facebook' | 'whatsapp' | null;
  awaiting_reply: boolean;
};

export type SalesAddressRow = {
  id: string;
  account_id: string;
  kind: 'billing' | 'shipping';
  line1: string;
  city: string;
  region: string;
  postal_code: string;
  country: string;
  is_default: boolean;
};

export type SalesActivityRow = {
  id: string;
  account_id: string | null;
  account_name: string | null;
  contact_id: string | null;
  contact_name: string | null;
  kind: 'call' | 'visit' | 'email' | 'note' | 'task';
  subject: string;
  due_at: string | null;
  done_at: string | null;
  owner_name: string | null;
};
