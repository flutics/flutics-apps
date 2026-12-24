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
});