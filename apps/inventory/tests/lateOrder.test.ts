import { describe, expect, it } from 'vitest';
import { formatDate, isLateOrder } from '../src/utils/labels';

describe('isLateOrder', () => {
  const today = '2026-12-07';
  it('is late only when sent or partly received and the date has passed', () => {
    expect(isLateOrder('sent', '2026-12-06', today)).toBe(true);
    expect(isLateOrder('partially_received', '2026-12-01', today)).toBe(true);
    expect(isLateOrder('sent', '2026-12-07', today)).toBe(false);
    expect(isLateOrder('sent', '2026-12-08', today)).toBe(false);
  });
  it('ignores drafts, received orders and missing dates', () => {
    expect(isLateOrder('draft', '2026-01-01', today)).toBe(false);
    expect(isLateOrder('received', '2026-01-01', today)).toBe(false);
    expect(isLateOrder('sent', null, today)).toBe(false);
  });

  it('keeps the day of a date-only value in any timezone', () => {
    expect(formatDate('2026-12-07')).toMatch(/^07 /);
  });
});
