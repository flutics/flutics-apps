import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { exitsByDept, funnel, headcountByMonth, personApi, PEOPLE_STAGES, tenure, toCoverage, weeksFrom, worstWeek, type PersonRow } from './model';

const today = dayjs('2026-06-15');
const P = (id: string, department: string, status: string, hired_on: string): PersonRow => ({ id, full_name: id, role: null, department, status, hired_on, custom: null });
const staff = [P('a', 'Produção', 'active', '2020-01-01'), P('b', 'Produção', 'vacation', '2026-03-01'), P('c', 'Produção', 'offboarded', '2019-01-01'), P('d', 'Comercial', 'probation', '2026-05-20')];

describe('people model', () => {
  it('maps coverage by week, counting only staff still on the payroll', () => {
    const weeks = weeksFrom(today);
    const monday = weeks[4].add(1, 'day').format('YYYY-MM-DD'); // the query's weeks start on Monday
    const cov = toCoverage(staff, [{ department: 'Produção', week: monday, absent: '1', headcount: 3 }], weeks);
    expect(cov.map((r) => [r.dept, r.total])).toEqual([['Produção', 2], ['Comercial', 1]]);
    expect(cov[0].cells[4]).toEqual({ out: 1, pct: 50 });
    expect(cov[0].cells.filter((c) => c.out).length).toBe(1);
  });

  it('finds the worst future week, or none', () => {
    const weeks = weeksFrom(today);
    const cov = toCoverage(staff, [{ department: 'Produção', week: weeks[5].add(1, 'day').format('YYYY-MM-DD'), absent: 1, headcount: 2 }], weeks);
    expect(worstWeek(cov, weeks, today)?.dept).toBe('Produção');
    expect(worstWeek(toCoverage(staff, [], weeks), weeks, today)).toBeUndefined();
  });

  it('counts headcount per month from admission dates, ignoring offboarded', () => {
    const { values } = headcountByMonth(staff, today);
    expect(values[11]).toBe(3);
    expect(values[0]).toBe(1);
  });

  it('buckets tenure and exits', () => {
    expect(tenure(staff, today).map((t) => t.value)).toEqual([2, 0, 0, 1]);
    expect(exitsByDept(staff)).toEqual([{ label: 'Produção', value: 33.3 }, { label: 'Comercial', value: 0 }]);
  });

  it('builds a cumulative funnel from stage_summary', () => {
    const stages = [{ key: 'a', label: 'A', color: '#000' }, { key: 'b', label: 'B', color: '#000' }];
    expect(funnel(stages, [{ stage: 'a', n: '3' }, { stage: 'b', n: 2 }]).map((s) => s.value)).toEqual([5, 2]);
  });

  it('moves people by writing the status enum', () => {
    expect(personApi.moveArgs?.('leave')).toEqual({ status: 'leave' });
    expect(PEOPLE_STAGES.map((s) => s.key)).toEqual(['probation', 'active', 'vacation', 'leave', 'offboarded']);
  });
});
