import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const billing = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');
const sales = readFileSync(new URL('../../sales/flutics.yaml', import.meta.url), 'utf8');

const billingFn = (name: string, end: string) =>
  billing.match(new RegExp(`${name}\\([\\s\\S]*?\\$${end}\\$;`))?.[0] ?? '';

describe('quote -> order -> invoice cross-app flow', () => {
  it('accepting a quote locks it, stays idempotent per quote and links the order', () => {
    const fn = sales.match(/create or replace function \{schema\}\.sales_accept_quote[\s\S]*?\$fn\$;/)?.[0] ?? '';
    expect(fn).toMatch(/quotes where id = p_quote_id and status in \('sent','accepted'\) and deleted_at is null for update/);
    expect(fn).toMatch(/select 1 from \{schema\}\.sales_orders where quote_id = p_quote_id and deleted_at is null/);
    expect(fn).not.toMatch(/quote_id = p_quote_id and deleted_at is null and \(p_client_ref/);
    expect(fn).toMatch(/update \{schema\}\.quotes set status = 'accepted'/);
    expect(fn).toMatch(/update \{schema\}\.opportunities set stage = 'won'/);
    expect(fn).toMatch(/update \{schema\}\.accounts set status = 'active' where status = 'prospect'/);
    expect(fn).toMatch(/insert into \{schema\}\.sales_orders[\s\S]*from \{schema\}\.quotes where id = p_quote_id/);
    expect(fn).toMatch(/for v_line in select \* from \{schema\}\.quote_lines where quote_id = p_quote_id and deleted_at is null order by line_no loop/);
    expect(fn).toMatch(/insert into \{schema\}\.sales_order_lines \([^)]*discount_bp, tax_minor, line_total_minor\)/);
    expect(fn).toMatch(/values \(v_oid, v_line\.line_no, v_line\.product_id, v_line\.description, v_line\.qty, v_line\.uom, v_line\.unit_price_minor, v_line\.discount_bp, v_line\.tax_minor, v_line\.line_total_minor\)/);
    expect(sales).toMatch(/accept_quote[\s\S]*status = 'sent' and valid_until < sales_today\(\)[\s\S]*QUOTE_EXPIRED/);
    expect(sales).toMatch(/quote_detail[\s\S]*where o\.quote_id = q\.id and o\.deleted_at is null/);
  });

  it('confirming an order is draft-only, computes the schedule and emits the invoice event', () => {
    expect(sales).toMatch(/id: confirm_order[\s\S]*select status = 'draft' from sales_orders where id = :order_id for update/);
    expect(sales).toMatch(/id: confirm_order[\s\S]*select exists \(select 1 from sales_order_lines where order_id = :order_id/);
    expect(sales).toMatch(/id: confirm_order[\s\S]*sales_build_schedule\(:order_id\)/);
    expect(sales).toMatch(/id: confirm_order[\s\S]*sales\.order_confirmed\.v1/);
    expect(billing).toMatch(/on: sales\.order_confirmed\.v1\s+action: invoice_order_v1/);
    expect(billing).toMatch(/id: invoice_order_v1[\s\S]*billing_invoice_order\(/);
  });

  it('the order invoice keeps the agreed installments, total and lines', () => {
    const fn = billing.match(/create or replace function \{schema\}\.billing_invoice_order[\s\S]*?\$fn\$;/)?.[0] ?? '';
    expect(fn).toMatch(/select id into v_inv from \{schema\}\.invoices where client_ref = p_order_id and deleted_at is null/);
    expect(fn).toMatch(/select id into v_inv from \{schema\}\.invoices where client_ref = p_order_id and deleted_at is null;\s+if v_inv is not null then return v_inv; end if;/);
    expect(fn).toMatch(/if exists \(select 1 from \{schema\}\.invoices i where i\.sales_order_id = p_order_id and i\.status <> 'void' and i\.deleted_at is null\) then return null; end if;/);
    expect(fn).toMatch(/sum\(\(e->>'amount_minor'\)::bigint\)[\s\S]*<> p_total/);
    expect(fn).toContain('for v_e in select * from json_array_elements(p_plan) loop');
    expect(fn).toMatch(/insert into \{schema\}\.installments \(invoice_id, seq, due_date, amount_minor, status\)/);
    expect(fn).toMatch(/insert into \{schema\}\.invoice_lines[\s\S]*\(v_e->>'id'\)::uuid/);
    expect(fn).toMatch(/update \{schema\}\.invoices set subtotal_minor = \(select sum\(line_total_minor\) from \{schema\}\.invoice_lines where invoice_id = v_inv\)/);
  });

  it('manual partial invoicing stays allowed while retried client_refs return first and auto-invoiced orders are blocked', () => {
    const fn = billing.match(/create or replace function \{schema\}\.billing_invoice_from_order[\s\S]*?\$fn\$;/)?.[0] ?? '';
    const clientRef = fn.indexOf('if p_client_ref is not null then');
    const orderGuard = fn.indexOf('An order with agreed installments is already invoiced');
    expect(clientRef).toBeGreaterThanOrEqual(0);
    expect(orderGuard).toBeGreaterThan(clientRef);
    // The auto invoice is the one keyed by client_ref = order id; manual partial invoices use random refs and stay allowed.
    expect(fn).toMatch(/if p_order_id is not null and exists \(\s*select 1 from \{schema\}\.invoices i\s+where i\.sales_order_id = p_order_id and i\.client_ref = p_order_id and i\.status <> 'void' and i\.deleted_at is null\s*\) then/);
    expect(fn).not.toMatch(/and not exists \(select 1 from \{schema\}\.invoice_lines/);
    expect(fn).toMatch(/O pedido já tem fatura com as parcelas combinadas/);
    expect(fn).toContain(`if v_total <> v_sub or exists (select 1 from json_array_elements(p_installments) e where coalesce((e->>'amount_minor')::bigint, 0) <= 0) then`);
    expect(fn).toMatch(/v_billed[\s\S]*> v_order_qty[\s\S]*Quantidade maior que o saldo a faturar/);
  });
});

describe('invoice payment and credit note transitions', () => {
  it('payment is idempotent and capped by the open balance', () => {
    const fn = billingFn('billing_record_payment', 'pay');
    expect(fn).toMatch(/from \{schema\}\.invoices where id = p_invoice_id and deleted_at is null for update/);
    expect(fn).toMatch(/where client_ref = p_client_ref and deleted_at is null limit 1/);
    expect(fn).toMatch(/if v_inv\.status is null or v_inv\.status in \('draft', 'void'\) or v_inv\.closed_at is not null/);
    expect(fn).toMatch(/p_amount_minor > v_inv\.total_minor - \{schema\}\.billing_net_paid\(p_invoice_id\)/);
    expect(fn).toContain('perform {schema}.billing_apply_payments(p_invoice_id);');
  });

  it('payments and credit notes move issued -> partial -> paid and back', () => {
    const fn = billingFn('billing_apply_payments', 'apply');
    expect(fn).toMatch(/when v_paid >= v_total then 'paid' when v_paid > 0 then 'partial' else 'issued'/);
    expect(fn).toMatch(/sum\(amount_minor\) over \(order by seq, id\) as upto/);
    expect(fn).toMatch(/status = case when c\.upto <= v_paid then 'paid' else 'open' end/);
    expect(billing).toMatch(/billing_net_paid[\s\S]*payments[\s\S]*credit_notes/);
  });

  it('credit notes are idempotent, capped by the invoice total and voidable', () => {
    const fn = billingFn('billing_issue_credit_note', 'icn');
    expect(fn).toMatch(/where client_ref = p_client_ref and deleted_at is null limit 1/);
    expect(fn).toMatch(/v_inv\.status is null or v_inv\.status not in \('issued', 'partial', 'paid'\)/);
    expect(fn).toMatch(/p_issued_on is not null and p_issued_on > v_today/);
    expect(fn).toMatch(/p_amount <= 0 or p_amount > v_inv\.total_minor - v_credited/);
    expect(fn).toContain('perform {schema}.billing_apply_payments(p_invoice_id);');
    const voidFn = billingFn('billing_void_credit_note', 'vcn');
    expect(voidFn).toMatch(/update \{schema\}\.credit_notes set status = 'void'/);
    expect(voidFn).toContain('perform {schema}.billing_apply_payments(v_inv);');
    expect(billing).toMatch(/id: issue_credit_note[\s\S]*client_ref: \{ type: text, optional: true/);
  });
});
