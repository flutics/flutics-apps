import { describe, expect, it } from 'vitest';
import { fxExponent } from '../src/utils/formatMoney';
import { shortQtyByLine } from '../src/domain/reservation';
import { inActivityTab, isOverdue } from '../src/domain/activities';

describe('fxExponent / round_half_even', () => {
  it('matches currency exponents', () => {
    expect(fxExponent('brl')).toBe(2);
    expect(fxExponent('JPY')).toBe(0);
  });
});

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
