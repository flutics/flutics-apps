import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  addDaysIso,
  daysOverdue,
  itemsCsvRows,
  overdueBucket,
  summarize,
  topOverdue,
  type CashAgingItem,
} from '../src/domain/cashAging';
import { csvText } from '../src/utils/exportCsv';

const today = '2025-06-15';
const item = (partial: Partial<CashAgingItem> & Pick<CashAgingItem, 'due_date' | 'open_minor' | 'side'>): CashAgingItem => ({
  id: partial.id ?? '1',
  ref_id: partial.ref_id ?? 'r1',
  doc: partial.doc ?? 'DOC',
  party: partial.party ?? 'Parceiro',
  due_date: partial.due_date,
  open_minor: partial.open_minor,
  side: partial.side,
});

describe('cashAging summarize', () => {
  it('places bucket boundaries at 1, 30, 31, 60, 61, 90 and 91 days overdue', () => {
    const cases: [string, ReturnType<typeof overdueBucket>][] = [
      [addDaysIso(today, -1), '1_30'],
      [addDaysIso(today, -30), '1_30'],
      [addDaysIso(today, -31), '31_60'],
      [addDaysIso(today, -60), '31_60'],
      [addDaysIso(today, -61), '61_90'],
      [addDaysIso(today, -90), '61_90'],
      [addDaysIso(today, -91), '90_plus'],
    ];
    for (const [due, bucket] of cases) {
      expect(overdueBucket(due, today)).toBe(bucket);
      expect(daysOverdue(due, today)).toBe(today.slice(0, 10) > due ? Math.floor((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86400000) : 0);
    }
  });

  it('treats due today as not overdue and inside the 7-day forecast', () => {
    expect(overdueBucket(today, today)).toBeNull();
    const s = summarize([item({ side: 'in', due_date: today, open_minor: 100 })], today);
    expect(s.overdue['1_30'].in.count).toBe(0);
    expect(s.forecast[7].in_minor).toBe(100);
  });

  it('uses reduced open_minor after partial payment allocation', () => {
    const s = summarize(
      [
        item({ side: 'in', due_date: addDaysIso(today, -10), open_minor: 4_000, id: 'a' }),
        item({ side: 'in', due_date: addDaysIso(today, -10), open_minor: 1_500, id: 'b' }),
      ],
      today,
    );
    expect(s.overdue['1_30'].in.total_minor).toBe(5_500);
  });

  it('ignores zero and negative open_minor', () => {
    const s = summarize(
      [
        item({ side: 'in', due_date: addDaysIso(today, -5), open_minor: 0 }),
        item({ side: 'out', due_date: addDaysIso(today, -5), open_minor: -1 }),
        item({ side: 'in', due_date: today, open_minor: 200 }),
      ],
      today,
    );
    expect(s.overdue['1_30'].in.count).toBe(0);
    expect(s.forecast[7].in_minor).toBe(200);
  });

  it('applies cumulative forecast windows and net in minus out', () => {
    const items = [
      item({ side: 'in', due_date: addDaysIso(today, 7), open_minor: 1_000 }),
      item({ side: 'in', due_date: addDaysIso(today, 8), open_minor: 2_000 }),
      item({ side: 'out', due_date: addDaysIso(today, 30), open_minor: 500 }),
      item({ side: 'out', due_date: addDaysIso(today, 31), open_minor: 3_000 }),
    ];
    const s = summarize(items, today);
    expect(s.forecast[7].in_minor).toBe(1_000);
    expect(s.forecast[30].in_minor).toBe(3_000);
    expect(s.forecast[7].out_minor).toBe(0);
    expect(s.forecast[30].out_minor).toBe(500);
    expect(s.forecast[60].out_minor).toBe(3_500);
    expect(s.forecast[30].net_minor).toBe(2_500);
  });
});

describe('cashAging topOverdue', () => {
  it('orders by open_minor desc, older due first on tie', () => {
    const rows = topOverdue(
      [
        item({ side: 'in', id: '1', due_date: addDaysIso(today, -20), open_minor: 100 }),
        item({ side: 'in', id: '2', due_date: addDaysIso(today, -40), open_minor: 100 }),
        item({ side: 'in', id: '3', due_date: addDaysIso(today, -5), open_minor: 200 }),
        item({ side: 'out', id: '4', due_date: addDaysIso(today, -1), open_minor: 9_999 }),
      ],
      'in',
      today,
    );
    expect(rows.map((r) => r.id)).toEqual(['3', '2', '1']);
  });
});

describe('cashAging CSV rows', () => {
  it('neutralises party names starting with = through csvText', () => {
    const rows = itemsCsvRows([item({ side: 'in', due_date: addDaysIso(today, -2), open_minor: 100, party: '=Evil' })], today);
    const csv = csvText(['Cliente ou fornecedor'], rows.map((r) => [r[4]]));
    expect(csv).toContain("'=Evil");
  });
});

describe('cash_aging_items manifest', () => {
  const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

  it('declares cash_aging_items with BRL filters, void installments, rejected bills and finance gate', () => {
    expect(yaml).toContain('id: cash_aging_items');
    expect(yaml).toMatch(/cash_aging_items[\s\S]*inst\.status <> 'void'/);
    expect(yaml).toMatch(/cash_aging_items[\s\S]*approval <> 'rejected'/);
    expect(yaml).toMatch(/cash_aging_items[\s\S]*currency = 'BRL'/);
    expect(yaml).toMatch(/cash_aging_items[\s\S]*has_group\('finance'\) or has_group\('viewer'\) or has_group\('ops-admin'\)/);
  });
});