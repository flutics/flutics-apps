import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (slug: string) => readFileSync(new URL(`./${slug}/flutics.yaml`, import.meta.url), 'utf8');

function exportBlock(yaml: string, name: string): string {
  const start = yaml.indexOf(`\n  - name: ${name}\n`);
  expect(start).toBeGreaterThanOrEqual(0);
  const next = yaml.indexOf('\n  - name: ', start + 1);
  return next === -1 ? yaml.slice(start) : yaml.slice(start, next);
}

describe('import v1 export contracts', () => {
  const sales = read('sales');
  const inventory = read('inventory');
  const billing = read('billing');

  it('sales adds document import actions shared with import', () => {
    for (const name of ['upsert_quote_v1', 'upsert_order_v1']) {
      const block = exportBlock(sales, name);
      expect(block).toMatch(/kind: action/);
      expect(block).toMatch(/share_with: \[app:import\]/);
    }
    const refs = exportBlock(sales, 'sales_document_refs_v1');
    expect(refs).toMatch(/share_with: \[app:import\]/);
    expect(refs).toMatch(/kind: text/);
    expect(refs).toMatch(/external_ref: text/);
    expect(refs).toMatch(/id: uuid/);
  });

  it('sales keeps prior import exports unchanged', () => {
    for (const name of ['upsert_account_v1', 'upsert_contact_v1', 'upsert_product_v1', 'sales_external_refs_v1']) {
      const block = exportBlock(sales, name);
      expect(block).toMatch(/share_with: \[app:import\]/);
    }
  });

  it('inventory adds stock balance import shared with import', () => {
    const action = exportBlock(inventory, 'import_stock_balance_v1');
    expect(action).toMatch(/kind: action/);
    expect(action).toMatch(/share_with: \[app:import\]/);
    const refs = exportBlock(inventory, 'stock_balance_import_refs_v1');
    expect(refs).toMatch(/share_with: \[app:import\]/);
    expect(refs).toMatch(/external_ref: text/);
    expect(refs).toMatch(/item_id: text/);
  });

  it('inventory keeps prior import exports unchanged', () => {
    for (const name of ['import_items_v1', 'upsert_supplier_v1', 'item_imports_v1', 'supplier_external_refs_v1']) {
      const block = exportBlock(inventory, name);
      expect(block).toMatch(/share_with: \[app:import\]/);
    }
  });

  it('inventory adds location import shared with import', () => {
    const action = exportBlock(inventory, 'upsert_location_v1');
    expect(action).toMatch(/kind: action/);
    expect(action).toMatch(/share_with: \[app:import\]/);
    const refs = exportBlock(inventory, 'location_import_refs_v1');
    expect(refs).toMatch(/share_with: \[app:import\]/);
    expect(refs).toMatch(/code: text/);
  });

  it('billing adds credit note import shared with import', () => {
    const action = exportBlock(billing, 'upsert_credit_note_v1');
    expect(action).toMatch(/kind: action/);
    expect(action).toMatch(/share_with: \[app:import\]/);
    const refs = exportBlock(billing, 'billing_external_refs_v1');
    expect(refs).toMatch(/credit_note/);
  });
});