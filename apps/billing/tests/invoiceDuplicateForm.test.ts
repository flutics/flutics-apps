import { describe, expect, it } from 'vitest';
import { invoiceLinesToFormItems } from '../src/utils/invoiceDuplicateForm';

describe('invoiceLinesToFormItems', () => {
  it('copies description, code, qty and unit price', () => {
    expect(
      invoiceLinesToFormItems([
        { description: 'Pendente Aurora', product_code: 'PD-AUR', qty: 12, unit_price_minor: 289000 },
        { description: null, product_code: null, qty: 2, unit_price_minor: 1000 },
      ]),
    ).toEqual([
      { description: 'Pendente Aurora', product_code: 'PD-AUR', qty: 12, unit_price_minor: 289000 },
      { qty: 2, unit_price_minor: 1000 },
    ]);
  });
});