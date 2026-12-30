import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync(new URL('../src/components/orderForms.tsx', import.meta.url), 'utf8');

describe('orderForms empty catalog hints', () => {
  it('uses localized hints when product and company lists are empty', () => {
    expect(src).toContain("t('No products registered. Register in Products.')");
    expect(src).toContain("t('No companies registered. Register in Companies.')");
    expect(src).toContain('notFoundContent={emptyList(products.loading, products.options.length, NO_PRODUCTS())}');
    expect(src).toContain('notFoundContent={emptyList(accounts.loading, accounts.options.length, NO_ACCOUNTS())}');
  });
});