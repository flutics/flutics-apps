import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildDuplicateQuoteLinePayload, buildDuplicateQuotePayload } from '../src/domain/duplicateQuote';

describe('duplicateQuote payloads', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-19T12:00:00Z'));
  });
  afterEach(() => vi.useRealTimers());

  it('builds save_quote without opportunity and omits empty optionals', () => {
    expect(buildDuplicateQuotePayload({ account_id: 'acc-1', contact_id: null, notes: '  ' }, 'new-id', 15)).toEqual({
      id: 'new-id',
      account_id: 'acc-1',
      notes: '  ',
      valid_until: '2027-01-03',
    });
  });

  it('keeps the source currency', () => {
    expect(buildDuplicateQuotePayload({ account_id: 'acc-1', currency: 'USD' }, 'n', 15).currency).toBe('USD');
  });

  it('builds save_quote_line with numeric qty', () => {
    expect(
      buildDuplicateQuoteLinePayload(
        { line_no: 1, product_id: 'p1', description: 'Item', qty: '4', uom: 'un', unit_price_minor: 100, discount_bp: 0, tax_minor: null },
        'q1',
        'l1',
      ),
    ).toEqual({
      id: 'l1',
      quote_id: 'q1',
      line_no: 1,
      product_id: 'p1',
      description: 'Item',
      qty: 4,
      uom: 'un',
      unit_price_minor: 100,
      discount_bp: 0,
    });
  });
});