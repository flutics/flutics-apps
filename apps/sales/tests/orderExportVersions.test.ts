import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

function exportBlock(name: string): string {
  const start = yaml.indexOf(`\n  - name: ${name}\n`);
  const next = yaml.indexOf('\n  - name: ', start + 1);
  return next === -1 ? yaml.slice(start) : yaml.slice(start, next);
}

/** Locked export contracts so billing imports can version without in-place breakage. */
describe('billing-facing order exports', () => {
  it('order_payment_plan_v2 keeps the published column contract', () => {
    const block = exportBlock('order_payment_plan_v2');
    expect(block).not.toMatch(/subtotal_minor/);
    expect(block).toMatch(/issued_at: timestamp/);
  });

  it('order_payment_plan_v3 exposes commercial totals for invoicing', () => {
    const block = exportBlock('order_payment_plan_v3');
    expect(block).toMatch(/subtotal_minor: bigint/);
    expect(block).toMatch(/tax_minor: bigint/);
    expect(block).toMatch(/discount_minor: bigint/);
  });

  it('order_lines_v2 keeps the published column contract', () => {
    const block = exportBlock('order_lines_v2');
    expect(block).not.toMatch(/description: text/);
    expect(block).toMatch(/product_code: text/);
  });

  it('order_lines_v3 adds line description and tax fields', () => {
    const block = exportBlock('order_lines_v3');
    expect(block).toMatch(/description: text/);
    expect(block).toMatch(/tax_minor: bigint/);
    expect(block).toMatch(/bom_revision: int/);
  });
});