import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sales = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');
const billing = readFileSync(new URL('../../billing/flutics.yaml', import.meta.url), 'utf8');

describe('quote -> order -> invoice loop', () => {
  it('accepting a sent quote creates one draft order from its lines and moves the quote/deal/customer', () => {
    const fn = sales.match(/create or replace function \{schema\}\.sales_accept_quote[\s\S]*?\$fn\$;/)?.[0] ?? '';
    expect(fn).toMatch(/quotes where id = p_quote_id and status in \('sent','accepted'\) and deleted_at is null for update/);
    expect(fn).toMatch(/select 1 from \{schema\}\.sales_orders where quote_id = p_quote_id and deleted_at is null/);
    expect(fn).toMatch(/update \{schema\}\.quotes set status = 'accepted'/);
    expect(fn).toMatch(/update \{schema\}\.opportunities set stage = 'won'/);
    expect(fn).toMatch(/update \{schema\}\.accounts set status = 'active' where status = 'prospect'/);
    expect(fn).toMatch(/insert into \{schema\}\.sales_orders \([^)]*quote_id[^)]*\)[\s\S]*'draft'[\s\S]*from \{schema\}\.quotes where id = p_quote_id/);
    expect(fn).toMatch(/for v_line in select \* from \{schema\}\.quote_lines where quote_id = p_quote_id and deleted_at is null order by line_no loop/);
    expect(fn).toMatch(/insert into \{schema\}\.sales_order_lines \([^)]*discount_bp, tax_minor, line_total_minor\)/);
    expect(fn).toMatch(/values \(v_oid, v_line\.line_no, v_line\.product_id, v_line\.description, v_line\.qty, v_line\.uom, v_line\.unit_price_minor, v_line\.discount_bp, v_line\.tax_minor, v_line\.line_total_minor\)/);
  });

  it('accept_quote rejects expired quotes and only sends quotes with lines', () => {
    expect(sales).toMatch(/id: send_quote[\s\S]*select status = 'draft' and exists \(select 1 from quote_lines where quote_id = :quote_id/);
    expect(sales).toMatch(/id: accept_quote[\s\S]*select not exists \(select 1 from quotes where id = :quote_id and status = 'sent' and valid_until < sales_today\(\)\)/);
    expect(sales).toMatch(/id: accept_quote[\s\S]*code: QUOTE_EXPIRED/);
    expect(sales).toMatch(/id: accept_quote[\s\S]*client_ref: \{ type: text, optional: true, default: ""/);
    expect(sales).toMatch(/id: accept_quote[\s\S]*sales_accept_quote\(:quote_id, nullif\(:client_ref, ''\)::uuid\)/);
  });

  it('confirms draft orders only and freezes the schedule total', () => {
    expect(sales).toMatch(/id: confirm_order[\s\S]*id: is_draft[\s\S]*select status = 'draft' from sales_orders where id = :order_id for update/);
    expect(sales).toMatch(/id: confirm_order[\s\S]*id: has_lines[\s\S]*from sales_order_lines where order_id = :order_id/);
    expect(sales).toMatch(/sales_build_schedule[\s\S]*if o\.payment_term_id is null or o\.total_minor <= 0 then/);
    expect(sales).toMatch(/sales_build_schedule[\s\S]*if exists \(select 1 from jsonb_array_elements\(v_plan\) e where \(e->>'amount_minor'\)::bigint <= 0\)/);
    expect(sales).toMatch(/sales_build_schedule[\s\S]*if \(select sum\(\(e->>'amount_minor'\)::bigint\) from jsonb_array_elements\(v_plan\) e\) <> o\.total_minor/);
    expect(sales).toMatch(/sales_schedule_of[\s\S]*case when v_i = v_n then v_left else floor\(p_total::numeric \* \(v_item->>'bp'\)::int \/ 10000\)::bigint end/);
  });

  it('Billing subscribes to order confirm and creates the invoice idempotently', () => {
    expect(sales).toMatch(/id: confirm_order[\s\S]*type: sales\.order_confirmed\.v1/);
    expect(billing).toMatch(/on: sales\.order_confirmed\.v1\s+action: invoice_order_v1/);
    const fn = billing.match(/create or replace function \{schema\}\.billing_invoice_order[\s\S]*?\$fn\$;/)?.[0] ?? '';
    expect(fn).toMatch(/select id into v_inv from \{schema\}\.invoices where client_ref = p_order_id/);
    expect(fn).toMatch(/where i\.sales_order_id = p_order_id and i\.status <> 'void' and i\.deleted_at is null/);
    expect(fn).toMatch(/if v_inv is not null then return v_inv; end if;/);
    expect(fn).not.toContain('return null;');
    expect(fn).toContain('for v_e in select * from json_array_elements(p_plan) loop');
    expect(fn).toMatch(/insert into \{schema\}\.installments \(invoice_id, seq, due_date, amount_minor, status\)/);
    expect(fn).toMatch(/insert into \{schema\}\.invoice_lines[\s\S]*sales_order_line_id/);
  });

  it('manual invoicing cannot duplicate an order already invoiced with lines, while client_ref retries return it', () => {
    const fn = billing.match(/create or replace function \{schema\}\.billing_invoice_from_order[\s\S]*?\$fn\$;/)?.[0] ?? '';
    expect(fn).toMatch(/if p_client_ref is not null then\s+select id into v_inv from \{schema\}\.invoices where client_ref = p_client_ref/);
    expect(fn).toMatch(/if p_order_id is not null and exists \(\s*select 1 from \{schema\}\.invoices i where i\.sales_order_id = p_order_id and i\.status <> 'void' and i\.deleted_at is null\s*\) then/);
    expect(fn).not.toMatch(/not exists \(select 1 from \{schema\}\.invoice_lines/);
    expect(fn.indexOf('if p_client_ref is not null then')).toBeLessThan(fn.indexOf('O pedido já tem fatura com as parcelas combinadas'));
  });
});

describe('invoice payment and credit note path', () => {
  it('record_payment applies oldest installments first and moves status forward', () => {
    expect(billing).toMatch(/id: record_payment[\s\S]*client_ref: \{ type: text, optional: true/);
    const record = billing.match(/create or replace function \{schema\}\.billing_record_payment[\s\S]*?\$pay\$;/)?.[0] ?? '';
    expect(record).toMatch(/where id = p_invoice_id and deleted_at is null for update/);
    expect(record).toMatch(/where client_ref = p_client_ref and deleted_at is null limit 1/);
    expect(record).toMatch(/p_amount_minor > v_inv\.total_minor - \{schema\}\.billing_net_paid\(p_invoice_id\)/);
    expect(record).toContain('perform {schema}.billing_apply_payments(p_invoice_id);');
    const apply = billing.match(/create or replace function \{schema\}\.billing_apply_payments[\s\S]*?\$apply\$;/)?.[0] ?? '';
    expect(apply).toMatch(/sum\(amount_minor\) over \(order by seq, id\) as upto/);
    expect(apply).toMatch(/when v_paid >= v_total then 'paid' when v_paid > 0 then 'partial' else 'issued'/);
  });

  it('credit notes are idempotent, capped by the invoice total and can be voided', () => {
    const issue = billing.match(/create or replace function \{schema\}\.billing_issue_credit_note[\s\S]*?\$icn\$;/)?.[0] ?? '';
    expect(issue).toMatch(/where client_ref = p_client_ref and deleted_at is null limit 1/);
    expect(issue).toMatch(/p_amount <= 0 or p_amount > v_inv\.total_minor - v_credited/);
    expect(issue).toContain('perform {schema}.billing_apply_payments(p_invoice_id);');
    const voidFn = billing.match(/create or replace function \{schema\}\.billing_void_credit_note[\s\S]*?\$vcn\$;/)?.[0] ?? '';
    expect(voidFn).toMatch(/update \{schema\}\.credit_notes set status = 'void'/);
    expect(voidFn).toContain('perform {schema}.billing_apply_payments(v_inv);');
    expect(billing).toMatch(/billing_net_paid[\s\S]*credit_notes[\s\S]*status = 'issued'/);
  });
});
