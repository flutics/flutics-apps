import { describe, expect, it } from 'vitest';
import { canRemind, daysOverdue, firstOverdueInstallment, formatReminderDate, reminderWithin24h } from '../src/utils/overdueReminder';

const inst = (due_date: string, status = 'open') => ({ due_date, status });

describe('overdue reminder helper', () => {
  const today = '2026-12-23';

  it('picks the earliest overdue installment', () => {
    const first = firstOverdueInstallment([inst('2026-12-20'), inst('2026-11-01', 'overdue')]);
    expect(first?.due_date).toBe('2026-11-01');
  });

  it('counts days overdue in São Paulo calendar days', () => {
    expect(daysOverdue('2026-12-20', today)).toBe(3);
    expect(daysOverdue('2026-12-23', today)).toBe(1);
  });

  it('allows remind when issued, emailed, overdue and outside cooldown', () => {
    expect(
      canRemind({
        status: 'issued',
        clientEmail: 'a@b.test',
        lastRemindedAt: null,
        installments: [inst('2026-10-01', 'overdue')],
        hasPositiveBalance: true,
        now: Date.parse('2026-12-23T15:00:00Z'),
      }).ok,
    ).toBe(true);
  });

  it('blocks when the client has no email', () => {
    const r = canRemind({
      status: 'issued',
      clientEmail: '  ',
      lastRemindedAt: null,
      installments: [inst('2026-10-01', 'overdue')],
      hasPositiveBalance: true,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('sem e-mail');
  });

  it('blocks within 24 hours of the last reminder', () => {
    const at = '2026-12-23T10:00:00Z';
    expect(reminderWithin24h(at, Date.parse('2026-12-23T20:00:00Z'))).toBe(true);
    const r = canRemind({
      status: 'partial',
      clientEmail: 'a@b.test',
      lastRemindedAt: at,
      installments: [inst('2026-10-01', 'overdue')],
      hasPositiveBalance: true,
      now: Date.parse('2026-12-23T20:00:00Z'),
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('24 horas');
  });

  it('allows again exactly after 24 hours', () => {
    const at = '2026-12-22T10:00:00Z';
    expect(reminderWithin24h(at, Date.parse('2026-12-23T10:00:01Z'))).toBe(false);
  });

  it('does not remind draft, void or fully paid invoices', () => {
    for (const status of ['draft', 'void', 'paid'] as const) {
      expect(
        canRemind({
          status,
          clientEmail: 'a@b.test',
          lastRemindedAt: null,
          installments: [inst('2026-10-01', 'overdue')],
          hasPositiveBalance: true,
        }).ok,
      ).toBe(false);
    }
    expect(
      canRemind({
        status: 'issued',
        clientEmail: 'a@b.test',
        lastRemindedAt: null,
        installments: [inst('2026-10-01', 'overdue')],
        hasPositiveBalance: false,
      }).ok,
    ).toBe(false);
  });

  it('does not remind when nothing is overdue yet', () => {
    expect(
      canRemind({
        status: 'issued',
        clientEmail: 'a@b.test',
        lastRemindedAt: null,
        installments: [inst('2027-01-05')],
        hasPositiveBalance: true,
      }).ok,
    ).toBe(false);
  });
});
describe('formatReminderDate', () => {
  it('uses DD/MM/AAAA in São Paulo time', () => {
    expect(formatReminderDate('2026-12-24T02:30:00Z')).toBe('23/12/2026');
  });
});
