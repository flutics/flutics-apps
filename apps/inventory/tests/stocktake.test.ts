import { describe, expect, it } from 'vitest';
import { stocktakeDiff, summarize } from '../src/utils/stocktake';

describe('stocktake', () => {
  it('summarize counts divergences', () => {
    const lines = [
      { expected: 10, counted: 10 },
      { expected: 5, counted: 7 },
      { expected: 3, counted: 1 },
      { expected: 2, counted: null },
    ];
    expect(summarize(lines)).toEqual({ counted: 3, divergences: 2, overages: 1, shortages: 1 });
  });

  it('diff is null when not counted', () => {
    expect(stocktakeDiff({ expected: 1, counted: null })).toBeNull();
    expect(stocktakeDiff({ expected: 1, counted: 4 })).toBe(3);
  });
});