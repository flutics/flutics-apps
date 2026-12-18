import { describe, expect, it } from 'vitest';
import { formatMoneyInput, parseMoneyInput } from '../src/format';

describe('formatMoneyInput', () => {
  it('formats pt-BR grouping and decimals', () => {
    expect(formatMoneyInput(23120, 2, false, '')).toBe('23.120,00');
    expect(formatMoneyInput(1234567.5, 2, false, '')).toBe('1.234.567,50');
    expect(formatMoneyInput(0, 2, false, '')).toBe('0,00');
    expect(formatMoneyInput(-42.5, 2, false, '')).toBe('-42,50');
  });

  it('preserves empty and in-progress typing', () => {
    expect(formatMoneyInput('', 2, false, '')).toBe('');
    expect(formatMoneyInput(null as unknown as string, 2, false, '')).toBe('');
    expect(formatMoneyInput(0, 2, true, '13,5')).toBe('13,5');
    expect(formatMoneyInput(0, 2, false, '')).toBe('0,00');
  });

  it('passes through non-numeric shells', () => {
    expect(formatMoneyInput('-', 2, false, '')).toBe('-');
  });
});

describe('parseMoneyInput', () => {
  it('normalises pt-BR and pasted decimals', () => {
    expect(parseMoneyInput('23.120,50')).toBe('23120.50');
    expect(parseMoneyInput('23120.50')).toBe('23120.50');
    expect(parseMoneyInput('13,5')).toBe('13.5');
    expect(parseMoneyInput('1.234')).toBe('1234');
    expect(parseMoneyInput('')).toBe('');
  });

  it('reads the last separator as decimal when both are present', () => {
    expect(parseMoneyInput('1,234.56')).toBe('1234.56');
    expect(parseMoneyInput('1.234,56')).toBe('1234.56');
  });

  it('treats every dot as grouping at precision 0 (JPY/CLP)', () => {
    expect(parseMoneyInput('1.23', 0)).toBe('123');
    expect(parseMoneyInput('1.234', 0)).toBe('1234');
  });
});
