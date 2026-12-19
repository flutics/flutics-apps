import { describe, expect, it } from 'vitest';
import { stockReceiptMoveSearch } from '../src/utils/stockReceiptNav';

describe('stockReceiptMoveSearch', () => {
  it('encodes the item id', () => {
    expect(stockReceiptMoveSearch('i2')).toBe('?item=i2');
    expect(stockReceiptMoveSearch('id/with/slash')).toBe('?item=id%2Fwith%2Fslash');
  });
});