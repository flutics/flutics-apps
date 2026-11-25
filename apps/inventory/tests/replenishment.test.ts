import { describe, expect, it } from 'vitest';
import { suggestReplenishmentQty, roundUpToMultiple } from '../src/utils/replenishment';

describe('roundUpToMultiple', () => {
  it('rounds up to MOQ', () => {
    expect(roundUpToMultiple(7, 5)).toBe(10);
    expect(roundUpToMultiple(10, 5)).toBe(10);
  });
});

describe('suggestReplenishmentQty', () => {
  it('includes shortage and rounds to pack', () => {
    const q = suggestReplenishmentQty({
      available: 22,
      minQty: 40,
      reorderQty: 60,
      shortageQty: 22,
      incomingQty: 0,
      moq: 10,
      packQty: 5,
    });
    expect(q).toBeGreaterThanOrEqual(60);
    expect(q % 10).toBe(0);
    expect(q % 5).toBe(0);
  });
});