import { describe, expect, it } from 'vitest';
import { defaultSupplierId, suggestReorderQty } from '../src/utils/reorder';

describe('suggestReorderQty', () => {
  it('covers deficit up to at least reorder_qty', () => {
    expect(suggestReorderQty({ available: 2, incoming_qty: 0, min_qty: 10, reorder_qty: 20 })).toBe(20);
    expect(suggestReorderQty({ available: 8, incoming_qty: 2, min_qty: 10, reorder_qty: 5 })).toBe(5);
  });

  it('accounts for incoming open-PO qty before deficit', () => {
    expect(suggestReorderQty({ available: 3, incoming_qty: 4, min_qty: 10, reorder_qty: 0 })).toBe(3);
    expect(suggestReorderQty({ available: 3, incoming_qty: 7, min_qty: 10, reorder_qty: 0 })).toBe(0);
  });

  it('never returns negative and uses reorder_qty when already covered', () => {
    expect(suggestReorderQty({ available: 50, incoming_qty: 0, min_qty: 10, reorder_qty: 0 })).toBe(0);
    expect(suggestReorderQty({ available: 50, incoming_qty: 0, min_qty: 10, reorder_qty: 12 })).toBe(12);
  });

  it('coerces string numbers', () => {
    expect(suggestReorderQty({ available: '1', incoming_qty: '2', min_qty: '10', reorder_qty: '0' })).toBe(7);
  });
});

describe('defaultSupplierId', () => {
  it('returns the most frequent non-null supplier_id', () => {
    expect(
      defaultSupplierId([
        { supplier_id: 'a' },
        { supplier_id: 'b' },
        { supplier_id: 'a' },
        { supplier_id: null },
      ]),
    ).toBe('a');
  });

  it('returns undefined when no supplier_id', () => {
    expect(defaultSupplierId([{ supplier_id: null }, {}])).toBeUndefined();
  });
});