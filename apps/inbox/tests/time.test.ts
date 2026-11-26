import { describe, expect, it } from 'vitest';
import { clockTime, relTime, replyWindow, slaBadge } from '../src/utils/time';

const now = new Date('2026-11-26T15:00:00-03:00');

describe('relTime / clockTime', () => {
  it('formats past and future spans', () => {
    expect(relTime('2026-11-26T14:15:00-03:00', now)).toBe('há 45 min');
    expect(relTime('2026-11-26T16:40:00-03:00', now)).toBe('em 1 h 40 min');
    expect(relTime('2026-11-27T13:15:00-03:00', now)).toBe('em 22 h');
    expect(relTime('2026-11-24T16:00:00-03:00', now)).toBe('há 1 dia');
  });
  it('uses São Paulo time', () => {
    expect(clockTime('2026-11-26T14:58:00-03:00', now)).toBe('14:58');
    expect(clockTime('2026-11-25T17:48:00-03:00', now)).toBe('25/11 17:48');
  });
});

describe('slaBadge', () => {
  const pending = { first_unanswered_at: '2026-11-26T13:15:00-03:00', sla_due_at: '2026-11-26T15:15:00-03:00' };
  it('maps sla_state', () => {
    expect(slaBadge({ ...pending, sla_state: 'warning' }, now)).toEqual({ label: 'Prazo vence em 15 min', tone: 'warning' });
    expect(slaBadge({ first_unanswered_at: '2026-11-26T12:10:00-03:00', sla_due_at: '2026-11-26T14:10:00-03:00', sla_state: 'breached' }, now)?.label).toBe('Prazo estourado há 50 min');
    expect(slaBadge({ first_unanswered_at: null, sla_due_at: null, sla_state: 'ok' }, now)).toBeNull();
  });
});

describe('replyWindow', () => {
  it('covers open, closing and closed DM windows; none for comments', () => {
    expect(replyWindow({ kind: 'dm', reply_window_ends_at: '2026-11-27T13:15:00-03:00' }, now)).toMatchObject({ open: true, tone: 'neutral' });
    expect(replyWindow({ kind: 'dm', reply_window_ends_at: '2026-11-26T17:00:00-03:00' }, now)).toMatchObject({ open: true, tone: 'warning' });
    expect(replyWindow({ kind: 'dm', reply_window_ends_at: '2026-11-25T16:00:00-03:00' }, now)).toMatchObject({ open: false, tone: 'danger' });
    expect(replyWindow({ kind: 'comment_thread', reply_window_ends_at: null }, now)).toBeNull();
  });
});
