import { describe, expect, it } from 'vitest';
import { AGING_BUCKET_ORDER, sortAgingBuckets, splitInstallments, sumAgingMinor } from '../src/domain/aging';
import { fxExponent, formatMinor } from '../src/utils/formatMoney';

describe('aging', () => {
  it('orders buckets', () => {
    const rows = [{ bucket: '90_plus' }, { bucket: 'a_vencer' }, { bucket: '1_30' }];
    expect(sortAgingBuckets(rows).map((r) => r.bucket)).toEqual(['a_vencer', '1_30', '90_plus']);
    expect(AGING_BUCKET_ORDER.length).toBe(5);
  });

  it('sums minor units', () => {
    expect(sumAgingMinor([{ total_minor: 100 }, { total_minor: 250 }])).toBe(350n);
  });

  it('splits installments evenly with remainder', () => {
    expect(splitInstallments(100n, 3)).toEqual([34n, 33n, 33n]);
  });
});

describe('formatMoney', () => {
  it('formats BRL', () => {
    expect(fxExponent('brl')).toBe(2);
    expect(formatMinor(289000, 'BRL').includes('2.890')).toBe(true);
  });
});