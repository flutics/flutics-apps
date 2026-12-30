import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const sales = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('order and quote header totals', () => {
  it('rolls line tax into header tax_minor when lines change', () => {
    const order = sales.match(/create or replace function \{schema\}\.trg_order_retotal\(\)[\s\S]*?end; \$\$;/)?.[0] ?? '';
    expect(order).toMatch(/tax_minor = coalesce\(\(select sum\(tax_minor\)/);
    expect(order).toMatch(/sum\(tax_minor\) from \{schema\}\.sales_order_lines/);
    const quote = sales.match(/create or replace function \{schema\}\.trg_quote_retotal\(\)[\s\S]*?end; \$\$;/)?.[0] ?? '';
    expect(quote).toMatch(/tax_minor = coalesce\(\(select sum\(tax_minor\)/);
  });
});