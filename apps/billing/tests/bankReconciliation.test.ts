import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('bank reconciliation manifest', () => {
  it('declares bank_transactions table and SQL helpers', () => {
    expect(yaml).toMatch(/bank_transactions:[\s\S]*dedupe_key:/);
    expect(yaml).toContain('billing_import_bank_lines(p_lines jsonb)');
    expect(yaml).toContain('billing_reconcile_bank(p_id uuid, p_type text, p_target uuid)');
    expect(yaml).toContain('billing_set_bank_ignored(p_id uuid, p_ignored boolean)');
    expect(yaml).toContain('bank_transactions_dedupe_key_uq');
  });

  it('declares list and match queries', () => {
    expect(yaml).toContain('id: bank_transactions_list');
    expect(yaml).toContain('id: bank_match_targets');
    expect(yaml).toMatch(/bank_match_targets[\s\S]*'invoice'::text as kind/);
    expect(yaml).toMatch(/bank_match_targets[\s\S]*supplier_bill/);
  });

  it('declares import, reconcile, ignore and restore actions', () => {
    expect(yaml).toContain('id: import_bank_lines');
    expect(yaml).toContain('id: reconcile_bank_transaction');
    expect(yaml).toContain('id: ignore_bank_transaction');
    expect(yaml).toContain('id: restore_bank_transaction');
    expect(yaml).toMatch(/reconcile_bank_transaction[\s\S]*billing_reconcile_bank\(:id, :type, :target_id\)/);
    expect(yaml).toMatch(/import_bank_lines[\s\S]*billing_import_bank_lines\(:lines::jsonb\)/);
  });

  it('reconcile SQL delegates payment creation to billing_record_payment and billing_pay_bill', () => {
    const fn = yaml.match(/billing_reconcile_bank\(p_id uuid[\s\S]*?\$rec\$;/)?.[0] ?? '';
    expect(fn).toContain('billing_record_payment(');
    expect(fn).toContain('billing_pay_bill(');
    expect(fn).not.toMatch(/insert into \{schema\}\.payments/i);
    expect(yaml).toMatch(/reconcile_bank_transaction[\s\S]*billing\.order_payment_changed\.v1/);
  });

  it('reconcile SQL serializes the bank line and refuses a second reconciliation', () => {
    const fn = yaml.match(/billing_reconcile_bank\(p_id uuid[\s\S]*?\$rec\$;/)?.[0] ?? '';
    expect(fn).toMatch(/select \* into v_line from \{schema\}\.bank_transactions where id = p_id and deleted_at is null for update/);
    expect(fn).toMatch(/if v_line\.status <> 'pending' then\s+raise exception 'Lançamento já conciliado ou ignorado\.'/);
    expect(fn).toMatch(/if v_line\.amount_minor <= 0 then raise exception 'Entrada bancária só concilia com fatura a receber\.'/);
    expect(fn).toMatch(/if v_line\.amount_minor >= 0 then raise exception 'Saída bancária só concilia com conta a pagar\.'/);
    expect(fn).toMatch(/b\.status = 'open'[\s\S]*b\.approval <> 'rejected'[\s\S]*coalesce\(b\.currency, 'BRL'\) = v_line\.currency and b\.amount_minor = -v_line\.amount_minor[\s\S]*for update/);
    // The bank line is marked reconciled only after the payment call succeeds.
    expect(fn.indexOf('billing_record_payment(')).toBeLessThan(fn.indexOf('update {schema}.bank_transactions set'));
    expect(fn.indexOf('billing_pay_bill(')).toBeLessThan(fn.indexOf('update {schema}.bank_transactions set'));
  });

  it('import SQL validates the batch and dedupes by dedupe_key', () => {
    const fn = yaml.match(/billing_import_bank_lines\(p_lines jsonb\)[\s\S]*?\$ibl\$;/)?.[0] ?? '';
    expect(fn).toMatch(/jsonb_typeof\(p_lines\) <> 'array'/);
    expect(fn).toMatch(/jsonb_array_length\(p_lines\) > 500/);
    expect(fn).toMatch(/coalesce\(btrim\(r\.dedupe_key\), ''\) = ''/);
    expect(fn).toMatch(/r\.amount_minor is null or r\.amount_minor = 0/);
    expect(fn).toMatch(/r\.date !~ '\^\\d\{4\}-\\d\{2\}-\\d\{2\}\$'/);
    expect(fn).toContain('on conflict (dedupe_key) where deleted_at is null do nothing');
    expect(yaml).toMatch(/bank_transactions_dedupe_key_uq on \{schema\}\.bank_transactions \(dedupe_key\) where deleted_at is null/);
  });

  it('ignore/restore only flips pending <-> ignored and keeps reconciled lines locked', () => {
    const fn = yaml.match(/billing_set_bank_ignored\(p_id uuid, p_ignored boolean\)[\s\S]*?\$ign\$;/)?.[0] ?? '';
    expect(fn).toMatch(/if p_ignored then[\s\S]*set status = 'ignored'[\s\S]*where id = p_id and deleted_at is null and status = 'pending'/);
    expect(fn).toMatch(/else[\s\S]*set status = 'pending'[\s\S]*where id = p_id and deleted_at is null and status = 'ignored'/);
    expect(yaml).toMatch(/ignore_bank_transaction[\s\S]*billing_set_bank_ignored\(:id, true\)/);
    expect(yaml).toMatch(/restore_bank_transaction[\s\S]*billing_set_bank_ignored\(:id, false\)/);
  });

  it('match targets expose open invoice balances and approved/payable supplier bills', () => {
    const q = yaml.match(/id: bank_match_targets[\s\S]*?rate_limit:/)?.[0] ?? '';
    expect(q).toContain('(i.total_minor - billing_net_paid(i.id))::bigint as open_minor');
    expect(q).toMatch(/i\.status in \('issued', 'partial'\)/);
    expect(q).toMatch(/b\.status = 'open' and b\.approval <> 'rejected'/);
    expect(q).toMatch(/b\.approval = 'approved' or not billing_bill_needs_approval\(b\.amount_minor\)/);
  });
});