// Row shapes returned by the queries in flutics.yaml, plus the mappings that turn them into board items and charts.
import type { BomSnapshot } from './bom';
import { t } from './i18n';
import { localized } from './flutics-ui';
import type { BoardApi } from './kit/backend';

// bigint columns can arrive as strings.
const n = (v: unknown) => Number(v ?? 0);

export interface OrderRow {
  id: string; title: string; subtitle: string | null; stage: string; owner: string | null; owner_name: string | null; due_date: string | null;
  amount_minor: number | string; progress: number; flag: 'high' | 'normal' | 'low'; tags: string[] | null; custom: Record<string, string> | null;
  product: string | null; station: string | null; qty: number; produced_qty: number; scrap_qty: number; overdue: boolean;
  number: string | null; customer: string | null; planned_start: string | null; planned_end: string | null; actual_start: string | null; actual_end: string | null;
  bom_id: string | null; bom: BomSnapshot | null;
  sales_order_line_id: string | null; stock_synced_at: string | null;
}

export const orderApi: BoardApi<OrderRow> = {
  list: 'work_orders_list',
  listArgs: { limit: 500 },
  create: 'create_work_order',
  move: 'move_work_order',
  patch: 'update_work_order',
  events: { query: 'work_orders_events_list', idArg: 'work_order_id' },
  toItem: (r) => ({
    id: r.id, title: r.title, sub: r.subtitle ?? undefined, stage: r.stage, owner: r.owner_name ?? undefined, ownerId: r.owner ?? undefined, due: r.due_date ?? undefined,
    amount: n(r.amount_minor) || undefined, progress: r.progress, flag: r.flag === 'normal' ? undefined : r.flag, tags: r.tags ?? undefined, custom: r.custom ?? undefined,
    fields: { [t('Product')]: r.product ?? '—', [t('Station')]: r.station ?? '—', [t('Planned')]: n(r.qty), [t('Produced')]: n(r.produced_qty), [t('Scrap')]: n(r.scrap_qty) },
  }),
  createArgs: (i, owner) => ({ title: i.title, stage: i.stage, owner, due_date: i.due, qty: i.qty, amount_minor: i.amount, client_ref: crypto.randomUUID() }),
  patchArgs: (p, owner) => ({ ...(p.owner !== undefined && { owner }), due_date: p.due, custom: p.custom }),
};

export type StationStatus = 'running' | 'setup' | 'down' | 'idle';
export interface StationRow {
  id: string; name: string; kind: string | null; status: StationStatus; capacity_per_hour: number; status_note: string | null; position: number | string;
  order_title: string | null; qty: number | null; produced_qty: number | null;
}
export interface Station { id: string; name: string; position: number; status: StationStatus; op?: string; done?: number; plan?: number; note?: string }
export const toStation = (r: StationRow): Station => ({
  id: r.id, name: r.name, position: n(r.position), status: r.status, op: r.order_title ?? undefined, done: n(r.produced_qty), plan: n(r.qty), note: r.status_note ?? undefined,
});

export const CAUSE_LABEL: Record<string, string> = localized({
  tool_change: 'Tool change', material_shortage: 'Material shortage', corrective_maintenance: 'Corrective maintenance',
  setup: 'Setup', quality_adjustment: 'Quality adjustment', other: 'Other',
});
export interface DowntimeRow { cause: string; minutes: number | string }
export const downtimeRows = (rows: DowntimeRow[]) => rows.map((r) => ({ label: CAUSE_LABEL[r.cause] ?? r.cause, value: n(r.minutes) }));

/** Scrap as a share of everything produced, from the orders' reported quantities. */
export const scrapPct = (rows: OrderRow[]) => {
  const made = rows.reduce((a, r) => a + n(r.produced_qty), 0);
  return made ? (rows.reduce((a, r) => a + n(r.scrap_qty), 0) / made) * 100 : 0;
};

/** Orders still open whose due date has passed (`today` is YYYY-MM-DD). */
export const lateOrders = (rows: OrderRow[], doneStages: string[]) => rows.filter((r) => r.overdue && !doneStages.includes(r.stage));

/** Scrap share per order that has produced something, worst first. */
export const scrapByOrder = (rows: OrderRow[]) => rows.filter((r) => n(r.produced_qty) > 0)
  .map((r) => ({ label: r.title, value: Math.round((n(r.scrap_qty) / n(r.produced_qty)) * 1000) / 10 })).sort((a, b) => b.value - a.value).slice(0, 8);
