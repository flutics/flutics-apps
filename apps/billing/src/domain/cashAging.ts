import { AGING_LABELS, formatDatePt } from '../utils/labels';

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

export const OVERDUE_BUCKETS = ['1_30', '31_60', '61_90', '90_plus'] as const;
export type OverdueBucket = (typeof OVERDUE_BUCKETS)[number];

export const FORECAST_WINDOWS = [7, 30, 60, 90] as const;

export const FORECAST_LABELS: Record<(typeof FORECAST_WINDOWS)[number], string> = {
  7: 'Próximos 7 dias',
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

type SideTotals = { count: number; total_minor: number };

export type CashAgingSummary = {
  overdue: Record<OverdueBucket, { in: SideTotals; out: SideTotals }>;
  forecast: Record<(typeof FORECAST_WINDOWS)[number], { in_minor: number; out_minor: number; net_minor: number }>;
};

const emptySide = (): SideTotals => ({ count: 0, total_minor: 0 });

function initOverdue(): CashAgingSummary['overdue'] {
  return {
    '1_30': { in: emptySide(), out: emptySide() },
    '31_60': { in: emptySide(), out: emptySide() },
    '61_90': { in: emptySide(), out: emptySide() },
    '90_plus': { in: emptySide(), out: emptySide() },
  };
}

function initForecast(): CashAgingSummary['forecast'] {
  return { 7: { in_minor: 0, out_minor: 0, net_minor: 0 }, 30: { in_minor: 0, out_minor: 0, net_minor: 0 }, 60: { in_minor: 0, out_minor: 0, net_minor: 0 }, 90: { in_minor: 0, out_minor: 0, net_minor: 0 } };
}

export function summarize(items: CashAgingItem[], today: string): CashAgingSummary {
  const overdue = initOverdue();
  const forecast = initForecast();

  for (const item of items) {
    if (item.open_minor <= 0) continue;
    const due = item.due_date.slice(0, 10);
    const bucket = overdueBucket(due, today);
    if (bucket) {
      const slot = item.side === 'in' ? overdue[bucket].in : overdue[bucket].out;
      slot.count += 1;
      slot.total_minor += item.open_minor;
    }
    if (due >= today.slice(0, 10)) {
      for (const w of FORECAST_WINDOWS) {
        if (due <= addDaysIso(today, w)) {
          if (item.side === 'in') forecast[w].in_minor += item.open_minor;
          else forecast[w].out_minor += item.open_minor;
        }
      }
    }
  }
  for (const w of FORECAST_WINDOWS) forecast[w].net_minor = forecast[w].in_minor - forecast[w].out_minor;
  return { overdue, forecast };
}

export type TopOverdueRow = CashAgingItem & { days_overdue: number };

export function topOverdue(items: CashAgingItem[], side: CashAgingSide, today: string, n = 10): TopOverdueRow[] {
  return items
    .filter((i) => i.side === side && i.open_minor > 0 && isOverdue(i.due_date, today))
    .map((i) => ({ ...i, days_overdue: daysOverdue(i.due_date, today) }))
    .sort((a, b) => b.open_minor - a.open_minor || a.due_date.localeCompare(b.due_date) || a.id.localeCompare(b.id))
    .slice(0, n);
}

const brlMajor = (minor: number) => minor / 100;
const sideLabel = (side: CashAgingSide) => (side === 'in' ? 'A receber' : 'A pagar');

export const SUMMARY_CSV_HEADER = ['Seção', 'Faixa', 'A receber (qtd)', 'A receber (valor)', 'A pagar (qtd)', 'A pagar (valor)', 'Líquido'] as const;

export function summaryCsvRows(summary: CashAgingSummary): unknown[][] {
  const rows: unknown[][] = [];
  for (const bucket of OVERDUE_BUCKETS) {
    const o = summary.overdue[bucket];
    rows.push(['Inadimplência', AGING_LABELS[bucket], o.in.count, brlMajor(o.in.total_minor), o.out.count, brlMajor(o.out.total_minor), '']);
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
      const overdue = isOverdue(due, today);
      const bucketKey = overdue ? overdueBucket(due, today) : null;
      const faixa = bucketKey ? (AGING_LABELS[bucketKey] ?? bucketKey) : 'A vencer';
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