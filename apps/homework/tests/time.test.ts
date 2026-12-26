import { describe, expect, it } from 'vitest';
import { dueBadge, duration, relTime } from '../src/utils/time';

const NOW = new Date('2026-11-26T15:00:00-03:00');

describe('duration', () => {
  it('formats seconds as m:ss', () => {
    expect(duration(47)).toBe('0:47');
    expect(duration(60)).toBe('1:00');
    expect(duration(125)).toBe('2:05');
  });
});

describe('dueBadge', () => {
  it('is null without a due date', () => {
    expect(dueBadge(null, NOW)).toBeNull();
  });
  it('flags overdue in danger tone', () => {
    expect(dueBadge('2026-11-25T23:59:00-03:00', NOW)).toMatchObject({ tone: 'danger' });
  });
  it('warns when due within a day', () => {
    expect(dueBadge('2026-11-27T10:00:00-03:00', NOW)).toMatchObject({ tone: 'warning' });
  });
  it('is neutral when further out', () => {
    expect(dueBadge('2026-11-30T10:00:00-03:00', NOW)).toMatchObject({ tone: 'neutral' });
  });
});

describe('relTime', () => {
  it('uses past and future phrasing', () => {
    expect(relTime('2026-11-26T13:00:00-03:00', NOW)).toBe('há 2 h');
    expect(relTime('2026-11-27T15:00:00-03:00', NOW)).toBe('em 1 dia');
  });
});
