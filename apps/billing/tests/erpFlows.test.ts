import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const billing = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');
const sales = readFileSync(new URL('../../sales/flutics.yaml', import.meta.url), 'utf8');
const inventory = readFileSync(new URL('../../inventory/flutics.yaml', import.meta.url), 'utf8');
const shipping = readFileSync(new URL('../../shipping/flutics.yaml', import.meta.url), 'utf8');

const manifestYaml = { sales, billing, inventory, shipping };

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
    expect(fn).toMatch(/tax_minor, discount_minor, total_minor/);
    expect(fn).toMatch(/coalesce\(nullif\(v_e->>'description', ''\), v_e->>'product_code'\)/);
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

describe('cross-app event wiring', () => {
  it('order confirmed fans out to billing invoice and inventory reservation', () => {
    expect(sales).toMatch(/type: sales\.order_confirmed\.v1/);
    expect(billing).toMatch(/on: sales\.order_confirmed\.v1\s+action: invoice_order_v1/);
    expect(inventory).toMatch(/on: sales\.reservation_requested\.v1\s+action: replace_reservation_v1/);
    expect(sales).toMatch(/id: confirm_order[\s\S]*type: sales\.reservation_requested\.v1/);
  });

  it('shipment delivered drives sales apply_shipment_v1', () => {
    expect(shipping).toMatch(/type: shipping\.shipment_delivered\.v1/);
    expect(sales).toMatch(/on: shipping\.shipment_delivered\.v1\s+action: apply_shipment_v1/);
    expect(sales).toMatch(/name: apply_shipment_v1[\s\S]*share_with: \[app:shipping\]/);
  });

  it('PO receipt emit wires billing bill_receipt_v1 with rcv source_key idempotency', () => {
    expect(inventory).toMatch(/type: inventory\.po_received\.v1/);
    expect(inventory).toMatch(/inventory_po_received_event/);
    expect(inventory).toMatch(/'receipt:' \|\| m\.id::text as dedupe_key/);
    expect(billing).toMatch(/on: inventory\.po_received\.v1\s+action: bill_receipt_v1/);
    expect(billing).toMatch(/name: bill_receipt_v1[\s\S]*share_with: \[app:inventory\]/);
    const fn = billingFn('billing_bill_receipts', 'rcpt');
    expect(fn).toMatch(/'rcv:' \|\| r\.movement_id/);
    expect(fn).toMatch(/on conflict \(source_key\) where source_key is not null and deleted_at is null do nothing/);
    expect(billing).toMatch(/id: bill_receipt_v1[\s\S]*billing_bill_receipts\(/);
  });

  it('receipt reversal voids the payable through void_receipt_bill_v1', () => {
    expect(inventory).toMatch(/type: inventory\.receipt_reversed\.v1/);
    expect(billing).toMatch(/on: inventory\.receipt_reversed\.v1\s+action: void_receipt_bill_v1/);
    expect(billing).toMatch(/name: void_receipt_bill_v1[\s\S]*share_with: \[app:inventory\]/);
    expect(billing).toMatch(/id: void_receipt_bill_v1[\s\S]*billing_bill_receipts\('\[]'::jsonb, jsonb_build_array\(:movement_id::text\)\)/);
  });

  it('every emits entry in sales, billing, inventory and shipping declares schema and a .vN type', () => {
    for (const [slug, yaml] of Object.entries(manifestYaml)) {
      const emits = yaml.match(/^\s+emits:\s*$/gm) ?? [];
      expect(emits.length, slug).toBeGreaterThan(0);
      const blocks = yaml.split(/\n  - id: /);
      const emitSections = blocks.flatMap((b) => (b.includes('\n    emits:\n') ? [b] : []));
      for (const block of emitSections) {
        const types = [...block.matchAll(/^\s+- type: (\S+)/gm)].map((m) => m[1]);
        for (const type of types) {
          expect(type, `${slug} ${type}`).toMatch(/\.v\d+$/);
          const slice = block.slice(block.indexOf(`- type: ${type}`));
          expect(slice, `${slug} ${type}`).toMatch(/\n\s+schema:\n/);
        }
      }
    }
  });

  it('apps use no flutics_rt function of their own', () => {
    // flutics_rt is shared by every workspace on the server; only core may define functions there.
    const appsDir = new URL('../../', import.meta.url);
    for (const app of readdirSync(appsDir)) {
      const file = new URL(`${app}/flutics.yaml`, appsDir);
      if (!existsSync(file)) continue;
      const yaml = readFileSync(file, 'utf8').replace(/drop function if exists flutics_rt\.\w+/g, '');
      const used = new Set([...yaml.matchAll(/flutics_rt\.(\w+)/g)].map((m) => m[1]));
      used.delete('current_user_id');
      expect([...used], app).toEqual([]);
    }
  });

  it('hook functions with a fixed search_path read no imported view', () => {
    // Their search_path has only the app schema, so an imported view fails at run time.
    const appsDir = new URL('../../', import.meta.url);
    for (const app of readdirSync(appsDir)) {
      const file = new URL(`${app}/flutics.yaml`, appsDir);
      if (!existsSync(file)) continue;
      const yaml = readFileSync(file, 'utf8');
      const imports = [...(yaml.match(/^imports:\n((?: +.*\n|\n)+)/m)?.[1] ?? '').matchAll(/^ +- [\w-]+\.(\w+)/gm)].map((m) => m[1]);
      const fixed = [...yaml.matchAll(/create or replace function[^$]*set search_path[^$]*\$(\w*)\$([\s\S]*?)\$\1\$/g)]
        .map((m) => m[2].replace(/--.*/g, ''))
        .join('\n');
      expect(imports.filter((v) => new RegExp(`(from|join)\\s+${v}\\b`).test(fixed)), app).toEqual([]);
    }
  });

  it('subscriber actions are exported to their publisher app', () => {
    const pairs: Array<{ consumer: string; publisher: string; on: string; action: string }> = [
      { consumer: 'billing', publisher: 'sales', on: 'sales.order_confirmed.v1', action: 'invoice_order_v1' },
      { consumer: 'billing', publisher: 'inventory', on: 'inventory.po_received.v1', action: 'bill_receipt_v1' },
      { consumer: 'billing', publisher: 'inventory', on: 'inventory.receipt_reversed.v1', action: 'void_receipt_bill_v1' },
      { consumer: 'sales', publisher: 'shipping', on: 'shipping.shipment_delivered.v1', action: 'apply_shipment_v1' },
      { consumer: 'inventory', publisher: 'sales', on: 'sales.reservation_requested.v1', action: 'replace_reservation_v1' },
    ];
    for (const { consumer, publisher, on, action } of pairs) {
      const yaml = manifestYaml[consumer as keyof typeof manifestYaml];
      expect(yaml).toMatch(new RegExp(`on: ${on.replace('.', '\\.')}\\s+action: ${action}`));
      expect(yaml).toMatch(new RegExp(`name: ${action}[\\s\\S]*share_with: \\[app:${publisher}\\]`));
    }
  });
});
