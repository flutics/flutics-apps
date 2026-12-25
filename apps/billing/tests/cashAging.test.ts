import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  AGING_BUCKETS,
  addDaysIso,
  agingBucket,
  buildForecast,
  daysOverdue,
  forecastTotals,
  itemsCsvRows,
  overdueBucket,
  partyAgingRows,
  summarize,
  summaryCsvRows,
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

describe('aging buckets', () => {
  it('places every boundary at due today, 1, 30, 31, 60, 61, 90 and 91 days overdue', () => {
    const cases: [string, ReturnType<typeof agingBucket>][] = [
      [today, 'a_vencer'],
      [addDaysIso(today, 1), 'a_vencer'],
      [addDaysIso(today, -1), '1_30'],
      [addDaysIso(today, -30), '1_30'],
      [addDaysIso(today, -31), '31_60'],
      [addDaysIso(today, -60), '31_60'],
      [addDaysIso(today, -61), '61_90'],
      [addDaysIso(today, -90), '61_90'],
      [addDaysIso(today, -91), '90_plus'],
    ];
    for (const [due, bucket] of cases) {
      expect(agingBucket(due, today), due).toBe(bucket);
      expect(overdueBucket(due, today), due).toBe(bucket === 'a_vencer' ? null : bucket);
    }
    expect(AGING_BUCKETS).toEqual(['a_vencer', '1_30', '31_60', '61_90', '90_plus']);
  });

  it('counts days overdue from the calendar date and floors at zero', () => {
    expect(daysOverdue(addDaysIso(today, -1), today)).toBe(1);
    expect(daysOverdue(addDaysIso(today, -91), today)).toBe(91);
    expect(daysOverdue(today, today)).toBe(0);
    expect(daysOverdue(addDaysIso(today, 5), today)).toBe(0);
  });
});

describe('cashAging summarize', () => {
  it('groups open balances into all five buckets for AR and AP', () => {
    const items = [
      item({ side: 'in', due_date: today, open_minor: 100, id: 'a' }),
      item({ side: 'in', due_date: addDaysIso(today, 20), open_minor: 200, id: 'b' }),
      item({ side: 'in', due_date: addDaysIso(today, -1), open_minor: 300, id: 'c' }),
      item({ side: 'in', due_date: addDaysIso(today, -31), open_minor: 400, id: 'd' }),
      item({ side: 'in', due_date: addDaysIso(today, -61), open_minor: 500, id: 'e' }),
      item({ side: 'in', due_date: addDaysIso(today, -91), open_minor: 600, id: 'f' }),
      item({ side: 'out', due_date: addDaysIso(today, 10), open_minor: 50, id: 'g' }),
      item({ side: 'out', due_date: addDaysIso(today, -30), open_minor: 70, id: 'h' }),
    ];
    const s = summarize(items, today);
    expect(s.aging.a_vencer.in).toEqual({ count: 2, total_minor: 300 });
    expect(s.aging['1_30'].in).toEqual({ count: 1, total_minor: 300 });
    expect(s.aging['31_60'].in).toEqual({ count: 1, total_minor: 400 });
    expect(s.aging['61_90'].in).toEqual({ count: 1, total_minor: 500 });
    expect(s.aging['90_plus'].in).toEqual({ count: 1, total_minor: 600 });
    expect(s.aging.a_vencer.out).toEqual({ count: 1, total_minor: 50 });
    expect(s.aging['1_30'].out).toEqual({ count: 1, total_minor: 70 });
    expect('overdue' in s).toBe(false);
  });

  it('treats due today as not overdue and includes overdue in forecast windows', () => {
    const s = summarize(
      [
        item({ side: 'in', due_date: today, open_minor: 100, id: 'a' }),
        item({ side: 'in', due_date: addDaysIso(today, -10), open_minor: 50, id: 'b' }),
      ],
      today,
    );
    expect(s.aging['1_30'].in.count).toBe(1);
    expect(s.forecast[30].in_minor).toBe(150);
    expect(s.forecast[60].in_minor).toBe(150);
  });

  it('uses reduced open_minor after partial payment allocation and credit notes', () => {
    const s = summarize(
      [
        item({ side: 'in', due_date: addDaysIso(today, -10), open_minor: 4_000, id: 'a' }),
        item({ side: 'in', due_date: addDaysIso(today, -10), open_minor: 1_500, id: 'b' }),
      ],
      today,
    );
    expect(s.aging['1_30'].in).toEqual({ count: 2, total_minor: 5_500 });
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
    expect(s.aging['1_30'].out.count).toBe(0);
    expect(s.aging['1_30'].in.count).toBe(0);
    expect(s.forecast[30].in_minor).toBe(200);
  });

  it('applies cumulative forecast windows and net in minus out', () => {
    const items = [
      item({ side: 'in', due_date: addDaysIso(today, 7), open_minor: 1_000 }),
      item({ side: 'in', due_date: addDaysIso(today, 8), open_minor: 2_000 }),
      item({ side: 'in', due_date: addDaysIso(today, 35), open_minor: 4_000 }),
      item({ side: 'out', due_date: addDaysIso(today, 30), open_minor: 500 }),
      item({ side: 'out', due_date: addDaysIso(today, 61), open_minor: 3_000 }),
    ];
    const s = summarize(items, today);
    expect(s.forecast[30].in_minor).toBe(3_000);
    expect(s.forecast[60].in_minor).toBe(7_000);
    expect(s.forecast[30].out_minor).toBe(500);
    expect(s.forecast[60].out_minor).toBe(500);
    expect(s.forecast[90].out_minor).toBe(3_500);
    expect(s.forecast[30].net_minor).toBe(2_500);
    expect(s.forecast[90].in_minor).toBe(7_000);
  });
});

describe('partyAgingRows', () => {
  const items = [
    item({ side: 'in', id: '1', party: 'Alfa', due_date: addDaysIso(today, -5), open_minor: 100 }),
    item({ side: 'in', id: '2', party: 'Alfa', due_date: addDaysIso(today, -20), open_minor: 200 }),
    item({ side: 'in', id: '3', party: 'Beta', due_date: addDaysIso(today, -40), open_minor: 500 }),
    item({ side: 'out', id: '4', party: 'Alfa', due_date: addDaysIso(today, -5), open_minor: 900 }),
    item({ side: 'out', id: '5', party: 'Gama', due_date: today, open_minor: 50 }),
  ];

  it('groups by side and party, sorting by balance and keeping the oldest due date', () => {
    const rows = partyAgingRows(items, 'all', today);
    expect(rows.map((r) => [r.side, r.party, r.count, r.total_minor, r.days_overdue])).toEqual([
      ['in', 'Beta', 1, 500, 40],
      ['in', 'Alfa', 2, 300, 20],
      ['out', 'Alfa', 1, 900, 5],
      ['out', 'Gama', 1, 50, 0],
    ]);
    expect(rows.find((r) => r.side === 'in' && r.party === 'Alfa')?.oldest_due).toBe(addDaysIso(today, -20));
  });

  it('filters by bucket and supports "A vencer" (due today included)', () => {
    expect(partyAgingRows(items, '1_30', today).map((r) => `${r.side}:${r.party}`)).toEqual(['in:Alfa', 'out:Alfa']);
    expect(partyAgingRows(items, '31_60', today).map((r) => r.party)).toEqual(['Beta']);
    expect(partyAgingRows(items, 'a_vencer', today).map((r) => r.party)).toEqual(['Gama']);
  });
});

describe('cashflow forecast aggregation', () => {
  const rows = [
    { month: '2025-04-01', in_actual: 1000, out_actual: 400, in_expected: 0, out_expected: 0 },
    { month: '2025-05-01', in_actual: 2000, out_actual: 500, in_expected: 300, out_expected: 100 },
    { month: '2025-06-01', in_actual: 1500, out_actual: 200, in_expected: 800, out_expected: 900 },
    { month: '2025-07-01', in_actual: 0, out_actual: 0, in_expected: 600, out_expected: 100 },
    { month: '2025-08-01', in_actual: 0, out_actual: 0, in_expected: 400, out_expected: 50 },
    { month: '2025-10-01', in_actual: 0, out_actual: 0, in_expected: 9999, out_expected: 0 },
  ];

  it('splits realized and expected in/out and builds running balances per month', () => {
    const result = buildForecast(rows, today, 30);
    // today 2025-06-15 + 30d = 2025-07-15, so April through July are included.
    expect(result.map((r) => r.month)).toEqual(['2025-04', '2025-05', '2025-06', '2025-07']);
    expect(result[0]).toMatchObject({ realized_period: 600, expected_period: 0, realized_accum: 600, expected_accum: 0 });
    expect(result[1]).toMatchObject({ realized_period: 1500, expected_period: 200, realized_accum: 2100, expected_accum: 200 });
    expect(result[2]).toMatchObject({ realized_period: 1300, expected_period: -100, realized_accum: 3400, expected_accum: 100 });
    expect(result[3]).toMatchObject({ realized_period: 0, expected_period: 500, realized_accum: 3400, expected_accum: 600 });
  });

  it('extends rows for 60 and 90 day horizons and totals all columns', () => {
    const h60 = buildForecast(rows, today, 60);
    expect(h60.map((r) => r.month)).toEqual(['2025-04', '2025-05', '2025-06', '2025-07', '2025-08']);
    const h90 = buildForecast(rows, today, 90);
    expect(h90.map((r) => r.month)).toEqual(['2025-04', '2025-05', '2025-06', '2025-07', '2025-08']);
    const totals = forecastTotals(h90);
    expect(totals).toMatchObject({
      in_actual: 4500,
      out_actual: 1100,
      in_expected: 2100,
      out_expected: 1150,
      realized_period: 3400,
      expected_period: 950,
      realized_accum: 3400,
      expected_accum: 950,
    });
  });

  it('accepts bigint values serialized as strings and handles empty data', () => {
    const result = buildForecast([{ month: '2025-06-01', in_actual: '100', out_actual: null, in_expected: '50', out_expected: '25' }], today, 30);
    expect(result[0]).toMatchObject({ in_actual: 100, out_actual: 0, expected_period: 25 });
    expect(buildForecast([], today, 30)).toEqual([]);
    expect(forecastTotals([])).toMatchObject({ expected_accum: 0, realized_accum: 0 });
  });
});

describe('cashAging CSV rows', () => {
  it('neutralises party names starting with = through csvText', () => {
    const rows = itemsCsvRows([item({ side: 'in', due_date: addDaysIso(today, -2), open_minor: 100, party: '=Evil' })], today);
    const csv = csvText(['Cliente ou fornecedor'], rows.map((r) => [r[4]]));
    expect(csv).toContain("'=Evil");
  });

  it('exports all five aging buckets and forecast windows in the summary', () => {
    const summary = summarize(
      [
        item({ side: 'in', due_date: today, open_minor: 100 }),
        item({ side: 'out', due_date: addDaysIso(today, -95), open_minor: 50 }),
      ],
      today,
    );
    const rows = summaryCsvRows(summary);
    expect(rows.map((r) => r[1])).toEqual(['A vencer', '1–30 dias', '31–60 dias', '61–90 dias', '90+ dias', 'Próximos 30 dias', 'Próximos 60 dias', 'Próximos 90 dias']);
    expect(rows[0]).toEqual(['Vencimentos', 'A vencer', 1, 1, 0, 0, '']);
    expect(rows[4]).toEqual(['Vencimentos', '90+ dias', 0, 0, 1, 0.5, '']);
  });

  it('labels open future items as A vencer in the items CSV', () => {
    const rows = itemsCsvRows([item({ side: 'in', due_date: addDaysIso(today, 3), open_minor: 100 })], today);
    expect(rows[0].slice(0, 3)).toEqual(['A receber', 'A vencer', 'A vencer']);
    expect(rows[0][6]).toBe('');
  });
});

describe('cash_aging_items manifest', () => {
  const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');
  const query = yaml.slice(yaml.indexOf('- id: cash_aging_items'), yaml.indexOf('- id: income_statement'));

  it('declares cash_aging_items with BRL filters, void installments, rejected bills and finance gate', () => {
    expect(query).toContain('id: cash_aging_items');
    expect(query).toMatch(/inst\.status <> 'void'/);
    expect(query).toMatch(/approval <> 'rejected'/);
    expect(query).toMatch(/currency = 'BRL'/);
    expect(query).toMatch(/has_group\('finance'\) or has_group\('viewer'\) or has_group\('ops-admin'\)/);
  });

  it('nets partial payments and issued credit notes and excludes cancelled or draft invoices', () => {
    expect(query).toMatch(/billing_net_paid\(inst\.invoice_id\)/);
    expect(query).toMatch(/i\.status in \('issued','partial'\)/);
    expect(query).not.toMatch(/i\.status in \([^)]*'void'/);
    expect(query).not.toMatch(/i\.status in \([^)]*'draft'/);
    const netPaid = yaml.match(/create or replace function \{schema\}\.billing_net_paid[\s\S]*?\$net\$;/)?.[0] ?? '';
    expect(netPaid).toMatch(/payments[\s\S]*status = 'posted'[\s\S]*reverses_id is null/);
    expect(netPaid).toMatch(/credit_notes[\s\S]*status = 'issued'/);
  });

  it('bumps billing seed version for the richer demo fixtures', () => {
    expect(yaml).toMatch(/insert into \{schema\}\.settings \(singleton, demo_mode, seed_version\) values \('main', true, 3\)/);
    expect(yaml).toMatch(/seed_version >= 3/);
  });

  it('excludes void, paid and rejected bills from open AP', () => {
    expect(query).toMatch(/b\.status = 'open'/);
    expect(query).toMatch(/b\.approval <> 'rejected'/);
    expect(query).toMatch(/b\.deleted_at is null/);
  });
});
