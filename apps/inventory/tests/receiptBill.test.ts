import { describe, expect, it } from 'vitest';
import { receiptDueDate } from '../src/utils/receiptBill';

const today = new Date(2026, 11, 7);
describe('receiptDueDate', () => {
  it('adds the days in the terms', () => {
    expect(receiptDueDate('30 dias boleto', today)).toBe('2027-01-06');
    expect(receiptDueDate('28 ddl', today)).toBe('2027-01-04');
  });
  it('uses the first number of an installment plan', () => expect(receiptDueDate('30/60/90 dias', today)).toBe('2027-01-06'));
  it('is due today without a number', () => {
    expect(receiptDueDate('à vista', today)).toBe('2026-12-07');
    expect(receiptDueDate(null, today)).toBe('2026-12-07');
  });
});
