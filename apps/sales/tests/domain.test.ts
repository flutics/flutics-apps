import { describe, expect, it } from 'vitest';
import { fxExponent } from '../src/utils/formatMoney';
import { bomQtyRequired, lineTotalMinor, roundHalfEven } from '../src/domain/bom';
import { shortQtyByLine } from '../src/domain/reservation';
import { deriveLineStage, reservationSourceKey } from '../src/domain/lineStage';

describe('fxExponent / round_half_even', () => {
  it('matches currency exponents', () => {
    expect(fxExponent('brl')).toBe(2);
    expect(fxExponent('JPY')).toBe(0);
  });

  it('bankers rounding', () => {
    expect(roundHalfEven(2.5, 0)).toBe(2);
    expect(roundHalfEven(3.5, 0)).toBe(4);
    expect(roundHalfEven(2.675, 2)).toBe(2.68);
  });
});

describe('line totals', () => {
  it('applies discount basis points', () => {
    expect(lineTotalMinor(10, 289000, 500, 0)).toBe(BigInt(2745500));
  });
});

describe('BOM explosion', () => {
  it('adds scrap percent', () => {
    expect(bomQtyRequired(24, 1, 5)).toBeCloseTo(25.2, 4);
    expect(bomQtyRequired(36, 1, 0)).toBe(36);
  });
});

describe('line stage machine', () => {
  const base: Parameters<typeof deriveLineStage>[0] = {
    orderStatus: 'confirmed',
    qty: 24,
    deliveredQty: 0,
    makePolicy: 'make',
    reservedCompleteAt: null,
    assemblyStartedAt: null,
    finishedQty: 0,
    shippedQty: 0,
  };

  it('progresses through stages', () => {
    expect(deriveLineStage(base)).toBe('pedido');
    expect(deriveLineStage({ ...base, reservedCompleteAt: '2026-11-18' })).toBe('pecas_reservadas');
    expect(deriveLineStage({ ...base, reservedCompleteAt: 'x', assemblyStartedAt: 'y' })).toBe('em_montagem');
    expect(deriveLineStage({ ...base, finishedQty: 24 })).toBe('em_estoque');
    expect(deriveLineStage({ ...base, shippedQty: 1 })).toBe('em_expedicao');
    expect(deriveLineStage({ ...base, deliveredQty: 24 })).toBe('entregue');
  });

  it('skips assembly for buy policy', () => {
    expect(
      deriveLineStage({
        ...base,
        makePolicy: 'buy',
        assemblyStartedAt: '2026-11-21',
        reservedCompleteAt: '2026-11-18',
      }),
    ).toBe('pecas_reservadas');
  });
});

describe('reservation source_key', () => {
  it('is idempotent per order revision', () => {
    expect(reservationSourceKey('9b0c2f2b-1111-2222-3333-444455556666', 2)).toBe(
      'res:9b0c2f2b-1111-2222-3333-444455556666:2',
    );
  });
});
import { inActivityTab, isOverdue } from '../src/domain/activities';

describe('activity tabs', () => {
  const now = new Date('2026-11-26T15:00:00-03:00');
  const dueEarlierToday = { due_at: '2026-11-26T10:00:00-03:00', done_at: null };
  const dueLateTonight = { due_at: '2026-11-26T23:30:00-03:00', done_at: null }; // next day in UTC
  const done = { due_at: '2026-11-21T15:00:00-03:00', done_at: '2026-11-21T15:20:00-03:00' };
  const noDue = { due_at: null, done_at: null };

  it('buckets by São Paulo day and completion', () => {
    expect(inActivityTab(dueEarlierToday, 'today', now)).toBe(true);
    expect(inActivityTab(dueEarlierToday, 'overdue', now)).toBe(true);
    expect(inActivityTab(dueLateTonight, 'today', now)).toBe(true);
    expect(inActivityTab(dueLateTonight, 'overdue', now)).toBe(false);
    expect(inActivityTab(done, 'done', now)).toBe(true);
    expect(inActivityTab(done, 'open', now)).toBe(false);
    expect(inActivityTab(noDue, 'open', now)).toBe(true);
    expect(inActivityTab(noDue, 'today', now)).toBe(false);
    expect(isOverdue(done, now)).toBe(false);
  });
});

describe('shortQtyByLine', () => {
  it('sums short material per line and skips covered lines', () => {
    const m = shortQtyByLine([
      { order_line_id: 'a', short_qty: 2 },
      { order_line_id: 'a', short_qty: 1.5 },
      { order_line_id: 'b', short_qty: 0 },
    ]);
    expect(m.get('a')).toBe(3.5);
    expect(m.has('b')).toBe(false);
  });
});
