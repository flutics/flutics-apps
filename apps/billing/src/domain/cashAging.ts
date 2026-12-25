import { AGING_BUCKET_ORDER, type AgingBucket } from './aging';
import { AGING_LABELS, formatDatePt } from '../utils/labels';

export type { AgingBucket };

export type CashAgingSide = 'in' | 'out';

export type CashAgingItem = {
  side: CashAgingSide;
  id: string;
  ref_id: string;
  doc: string;
  party: string;
  due_date: string;
  open_minor: number;
};

export const AGING_BUCKETS = AGING_BUCKET_ORDER;
export const OVERDUE_BUCKETS = ['1_30', '31_60', '61_90', '90_plus'] as const;
export type OverdueBucket = (typeof OVERDUE_BUCKETS)[number];

export const CASH_HORIZONS = [30, 60, 90] as const;
export type CashHorizon = (typeof CASH_HORIZONS)[number];
export const FORECAST_WINDOWS = CASH_HORIZONS;
export type ForecastWindow = (typeof FORECAST_WINDOWS)[number];

export const CASH_HORIZON_LABELS: Record<CashHorizon, string> = {
  30: '30 dias',
  60: '60 dias',
  90: '90 dias',
};

export const FORECAST_LABELS: Record<ForecastWindow, string> = {
  30: 'Próximos 30 dias',
  60: 'Próximos 60 dias',
  90: 'Próximos 90 dias',
};

const dayMs = 86400000;

function parseDay(iso: string): number {
  return Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
}

export function addDaysIso(iso: string, n: number): string {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function daysOverdue(due_date: string, today: string): number {
  const diff = (parseDay(today) - parseDay(due_date)) / dayMs;
  return Math.max(0, Math.floor(diff));
}

export function isOverdue(due_date: string, today: string): boolean {
  return due_date.slice(0, 10) < today.slice(0, 10);
}

export function overdueBucket(due_date: string, today: string): OverdueBucket | null {
  if (!isOverdue(due_date, today)) return null;
  const days = daysOverdue(due_date, today);
  if (days >= 1 && days <= 30) return '1_30';
  if (days >= 31 && days <= 60) return '31_60';
  if (days >= 61 && days <= 90) return '61_90';
  if (days >= 91) return '90_plus';
  return null;
}

/** Aging bucket for a due date: due today and later are "A vencer". */
export function agingBucket(due_date: string, today: string): AgingBucket {
  return overdueBucket(due_date, today) ?? 'a_vencer';
}

type SideTotals = { count: number; total_minor: number };
type BucketSide = { in: SideTotals; out: SideTotals };

export type CashAgingSummary = {
  aging: Record<AgingBucket, BucketSide>;
  overdue: Record<OverdueBucket, BucketSide>;
  forecast: Record<ForecastWindow, { in_minor: number; out_minor: number; net_minor: number }>;
};

const emptySide = (): SideTotals => ({ count: 0, total_minor: 0 });
const emptyBucketSide = (): BucketSide => ({ in: emptySide(), out: emptySide() });

function initAging(): Record<AgingBucket, BucketSide> {
  return Object.fromEntries(AGING_BUCKETS.map((bucket) => [bucket, emptyBucketSide()])) as Record<AgingBucket, BucketSide>;
}

function initOverdue(): CashAgingSummary['overdue'] {
  return Object.fromEntries(OVERDUE_BUCKETS.map((bucket) => [bucket, emptyBucketSide()])) as Record<OverdueBucket, BucketSide>;
}

function initForecast(): CashAgingSummary['forecast'] {
  return Object.fromEntries(FORECAST_WINDOWS.map((w) => [w, { in_minor: 0, out_minor: 0, net_minor: 0 }])) as CashAgingSummary['forecast'];
}

export function summarize(items: CashAgingItem[], today: string): CashAgingSummary {
  const aging = initAging();
  const overdue = initOverdue();
  const forecast = initForecast();

  for (const item of items) {
    if (item.open_minor <= 0) continue;
    const due = item.due_date.slice(0, 10);
    const bucket = agingBucket(due, today);
    const agingSlot = aging[bucket];
    const slot = item.side === 'in' ? agingSlot.in : agingSlot.out;
    slot.count += 1;
    slot.total_minor += item.open_minor;
    if (bucket !== 'a_vencer') {
      const overdueSlot = overdue[bucket];
      const overdueSide = item.side === 'in' ? overdueSlot.in : overdueSlot.out;
      overdueSide.count += 1;
      overdueSide.total_minor += item.open_minor;
    }
    for (const w of FORECAST_WINDOWS) {
      if (due <= addDaysIso(today, w)) {
        if (item.side === 'in') forecast[w].in_minor += item.open_minor;
        else forecast[w].out_minor += item.open_minor;
      }
    }
  }
  for (const w of FORECAST_WINDOWS) forecast[w].net_minor = forecast[w].in_minor - forecast[w].out_minor;
  return { aging, overdue, forecast };
}

export type PartyAgingRow = {
  side: CashAgingSide;
  party: string;
  count: number;
  total_minor: number;
  oldest_due: string;
  days_overdue: number;
};

/** Open balance grouped by customer/supplier, optionally restricted to one aging bucket. */
export function partyAgingRows(items: CashAgingItem[], bucket: AgingBucket | 'all', today: string): PartyAgingRow[] {
  const rows = new Map<string, PartyAgingRow>();
  for (const item of items) {
    if (item.open_minor <= 0) continue;
    const due = item.due_date.slice(0, 10);
    if (bucket !== 'all' && agingBucket(due, today) !== bucket) continue;
    const key = `${item.side}\u0000${item.party}`;
    const row = rows.get(key);
    const days = daysOverdue(due, today);
    if (!row) {
      rows.set(key, { side: item.side, party: item.party, count: 1, total_minor: item.open_minor, oldest_due: due, days_overdue: days });
      continue;
    }
    row.count += 1;
    row.total_minor += item.open_minor;
    if (due < row.oldest_due) row.oldest_due = due;
    if (days > row.days_overdue) row.days_overdue = days;
  }
  return [...rows.values()].sort(
    (a, b) => a.side.localeCompare(b.side) || b.total_minor - a.total_minor || a.party.localeCompare(b.party),
  );
}

export type CashFlowSourceRow = {
  month: string;
  in_actual: number | string | null;
  out_actual: number | string | null;
  in_expected: number | string | null;
  out_expected: number | string | null;
};

export type ForecastRow = {
  month: string;
  in_actual: number;
  out_actual: number;
  in_expected: number;
  out_expected: number;
  realized_period: number;
  expected_period: number;
  realized_accum: number;
  expected_accum: number;
};

const num = (v: number | string | null | undefined) => Number(v ?? 0) || 0;

/** Monthly rows from the cash_flow query up to the selected day horizon, with running realized and forecast balances. */
export function buildForecast(rows: CashFlowSourceRow[], today: string, horizon: CashHorizon): ForecastRow[] {
  const endMonth = addDaysIso(today, horizon).slice(0, 7);
  let realizedAccum = 0;
  let expectedAccum = 0;
  return [...rows]
    .filter((r) => String(r.month).slice(0, 7) <= endMonth)
    .sort((a, b) => String(a.month).localeCompare(String(b.month)))
    .map((r) => {
      const in_actual = num(r.in_actual);
      const out_actual = num(r.out_actual);
      const in_expected = num(r.in_expected);
      const out_expected = num(r.out_expected);
      const realized_period = in_actual - out_actual;
      const expected_period = in_expected - out_expected;
      realizedAccum += realized_period;
      expectedAccum += expected_period;
      return {
        month: String(r.month).slice(0, 7),
        in_actual,
        out_actual,
        in_expected,
        out_expected,
        realized_period,
        expected_period,
        realized_accum: realizedAccum,
        expected_accum: expectedAccum,
      };
    });
}

export type ForecastTotals = {
  in_actual: number;
  out_actual: number;
  in_expected: number;
  out_expected: number;
  realized_period: number;
  expected_period: number;
  realized_accum: number;
  expected_accum: number;
};

export function forecastTotals(rows: ForecastRow[]): ForecastTotals {
  const totals: ForecastTotals = {
    in_actual: 0,
    out_actual: 0,
    in_expected: 0,
    out_expected: 0,
    realized_period: 0,
    expected_period: 0,
    realized_accum: 0,
    expected_accum: 0,
  };
  for (const r of rows) {
    totals.in_actual += r.in_actual;
    totals.out_actual += r.out_actual;
    totals.in_expected += r.in_expected;
    totals.out_expected += r.out_expected;
    totals.realized_period += r.realized_period;
    totals.expected_period += r.expected_period;
  }
  const last = rows[rows.length - 1];
  totals.realized_accum = last?.realized_accum ?? 0;
  totals.expected_accum = last?.expected_accum ?? 0;
  return totals;
}

const brlMajor = (minor: number) => minor / 100;
const sideLabel = (side: CashAgingSide) => (side === 'in' ? 'A receber' : 'A pagar');

export const SUMMARY_CSV_HEADER = ['Seção', 'Faixa', 'A receber (qtd)', 'A receber (valor)', 'A pagar (qtd)', 'A pagar (valor)', 'Líquido'] as const;

export function summaryCsvRows(summary: CashAgingSummary): unknown[][] {
  const rows: unknown[][] = [];
  for (const bucket of AGING_BUCKETS) {
    const bucketTotals = summary.aging[bucket];
    rows.push(['Vencimentos', AGING_LABELS[bucket], bucketTotals.in.count, brlMajor(bucketTotals.in.total_minor), bucketTotals.out.count, brlMajor(bucketTotals.out.total_minor), '']);
  }
  for (const w of FORECAST_WINDOWS) {
    const f = summary.forecast[w];
    rows.push(['Previsão', FORECAST_LABELS[w], '', brlMajor(f.in_minor), '', brlMajor(f.out_minor), brlMajor(f.net_minor)]);
  }
  return rows;
}

export const ITEMS_CSV_HEADER = ['Tipo', 'Situação', 'Faixa', 'Documento', 'Cliente ou fornecedor', 'Vencimento', 'Dias de atraso', 'Saldo em aberto'] as const;

export function itemsCsvRows(items: CashAgingItem[], today: string): unknown[][] {
  return [...items]
    .filter((item) => item.open_minor > 0)
    .sort((a, b) => a.due_date.localeCompare(b.due_date) || a.side.localeCompare(b.side) || a.id.localeCompare(b.id))
    .map((item) => {
      const due = item.due_date.slice(0, 10);
      const bucket = agingBucket(due, today);
      const overdue = bucket !== 'a_vencer';
      const faixa = AGING_LABELS[bucket] ?? bucket;
      return [
        sideLabel(item.side),
        overdue ? 'Vencido' : 'A vencer',
        faixa,
        item.doc,
        item.party,
        formatDatePt(due),
        overdue ? daysOverdue(due, today) : '',
        brlMajor(item.open_minor),
      ];
    });
}
