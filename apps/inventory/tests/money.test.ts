import { describe, expect, it } from 'vitest';
import { fxExponent, roundHalfEven, formatMinor } from '../src/utils/money';

describe('fxExponent', () => {
  it('returns 0 for JPY and CLP', () => {
    expect(fxExponent('JPY')).toBe(0);
    expect(fxExponent('clp')).toBe(0);
  });
  it('returns 2 for BRL', () => {
    expect(fxExponent('BRL')).toBe(2);
  });
});

describe('roundHalfEven', () => {
  it('rounds half to even', () => {
    expect(roundHalfEven(2.5, 0)).toBe(2);
    expect(roundHalfEven(3.5, 0)).toBe(4);
    expect(roundHalfEven(2.25, 1)).toBe(2.2);
    expect(roundHalfEven(2.35, 1)).toBe(2.4);
  });
});

describe('formatMinor', () => {
  it('formats BRL cents', () => {
    expect(formatMinor(150000, 'BRL')).toMatch(/1\.?500/);
  });
});