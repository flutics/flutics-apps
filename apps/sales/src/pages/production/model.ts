import { localizedList } from '../../flutics-ui';
// Production work orders: pure derivations over the rows of the Sales production_* queries (which read Production's exports).
export type WoStatus = 'planned' | 'released' | 'in_production' | 'qc' | 'done';
export const WO_STATUS: { key: WoStatus; label: string; stage: string }[] = localizedList([
  { key: 'planned', label: 'Planned', stage: 'planejada' },
  { key: 'released', label: 'Released', stage: 'separacao' },
  { key: 'in_production', label: 'In production', stage: 'producao' },
  { key: 'qc', label: 'Quality', stage: 'inspecao' },
  { key: 'done', label: 'Completed', stage: 'concluida' },
]);
export const woStatusLabel = (s: WoStatus) => WO_STATUS.find((x) => x.key === s)!.label;
const statusOfStage = (stage: string): WoStatus => WO_STATUS.find((s) => s.stage === stage)?.key ?? 'planned';

/** Row of `production_work_orders` (bigint and numeric may arrive as strings). */
export type WorkOrderRow = {
  work_order_id: string;
  number: string;
  title: string;
  product: string | null;
  customer: string | null;
  order_number: string | null;
  sales_order_id: string | null;
  sales_order_line_id: string | null;
  stage: string;
  qty: number | string;
  produced_qty: number | string;
  scrap_qty: number | string;
  due_date: string | null;
  planned_start: string | null;
  planned_end: string | null;
  actual_start: string | null;
  actual_end: string | null;
  released_at: string | null;
  qc_at: string | null;
  created_at: string;
  unit_cost_minor: number | string | null;
  cost_total_minor: number | string | null;
  line_total_minor: number | string | null;
  line_qty: number | string | null;
};

export type WorkOrder = {
  id: string;
  number: string;
  product: string;
  customer: string | null;
  order_id: string | null; // null = build to stock
  order_number: string | null;
  line_id: string | null;
  status: WoStatus;
  qty: number;
  produced_qty: number;
  scrap_qty: number;
  planned_start: string | null; // YYYY-MM-DD
  planned_end: string | null;
  actual_start: string | null;
  actual_end: string | null;
  released_at: string | null;
  qc_at: string | null;
  created_at: string;
  /** Frozen at completion; null before. */
  unit_cost_minor: number | null;
  /** Price per unit of the order line, for the margin; null for build-to-stock. */
  line_unit_price_minor: number | null;
};

const n = (v: number | string | null): number | null => (v == null ? null : Number(v));
export function toWorkOrder(r: WorkOrderRow): WorkOrder {
  const lineQty = n(r.line_qty);
  return {
    id: r.work_order_id,
    number: r.number,
    product: r.product ?? r.title,
    customer: r.customer,
    order_id: r.sales_order_id,
    order_number: r.order_number,
    line_id: r.sales_order_line_id,
    status: statusOfStage(r.stage),
    qty: Number(r.qty),
    produced_qty: Number(r.produced_qty),
    scrap_qty: Number(r.scrap_qty),
    planned_start: r.planned_start ?? r.planned_end,
    planned_end: r.planned_end ?? r.due_date,
    actual_start: r.actual_start,
    actual_end: r.actual_end,
    released_at: r.released_at,
    qc_at: r.qc_at,
    created_at: r.created_at,
    unit_cost_minor: n(r.unit_cost_minor),
    line_unit_price_minor: lineQty && lineQty > 0 && r.line_total_minor != null ? Number(r.line_total_minor) / lineQty : null,
  };
}

/** Row of `production_cost`. */
export type CostRow = {
  frozen: boolean;
  produced_qty: number | string;
  materials_minor: number | string;
  labor_minor: number | string;
  machine_minor: number | string;
  overhead_minor: number | string;
  total_minor: number | string;
  unit_cost_minor: number | string | null;
};
export type Cost = { materials: number; labor: number; machine: number; overhead: number; total: number; perUnit: number | null; frozen: boolean };
export const toCost = (r: CostRow | undefined): Cost | null =>
  r ? { materials: Number(r.materials_minor), labor: Number(r.labor_minor), machine: Number(r.machine_minor), overhead: Number(r.overhead_minor), total: Number(r.total_minor), perUnit: n(r.unit_cost_minor), frozen: r.frozen } : null;

export type TimeRow = { id: string; resource_key: string; resource_name: string | null; worker_name: string | null; kind: 'labor' | 'machine'; work_date: string; hours: number | string; rate_minor: number | string; overhead_minor: number | string };
export type MaterialRow = { item_id: string; sku: string; name: string; uom: string; reserved_qty: number | string; consumed_qty: number | string; unit_cost_minor: number | string; cost_minor: number | string };
export type CapacityRow = { key: string; name: string; weekly_hours: number | string; week: string | null; hours: number | string };

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d.slice(0, 10)}T00:00:00Z`);
export const addDays = (d: string, k: number) => new Date(ms(d) + k * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);
export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Open and past its planned end. */
export const isLate = (wo: WorkOrder, today: string) => wo.status !== 'done' && wo.planned_end != null && wo.planned_end < today;
/** Days the work order finished (or is finishing) after plan; negative when early; null with no planned end. */
export const delayDays = (wo: WorkOrder, today: string): number | null => (wo.planned_end ? daysBetween(wo.planned_end, wo.actual_end ?? today) : null);

/** Margin per unit against the order line's price, before delivery and taxes; null until there is a unit cost and a price. */
export const unitMargin = (price: number | null, perUnit: number | null): number | null => (price == null || perUnit == null ? null : Math.round(price - perUnit));

export type WoFilter = { status: WoStatus | 'all'; q: string; product: string; lateOnly: boolean };
export function filterWorkOrders(wos: WorkOrder[], f: WoFilter, today: string): WorkOrder[] {
  const q = f.q.trim().toLowerCase();
  return wos.filter(
    (w) =>
      (f.status === 'all' || w.status === f.status) &&
      (!f.product || w.product === f.product) &&
      (!f.lateOnly || isLate(w, today)) &&
      (!q || [w.number, w.order_number ?? '', w.customer ?? '', w.product].some((t) => t.toLowerCase().includes(q))),
  );
}

export const mondayOf = (d: string) => addDays(d, -((new Date(ms(d)).getUTCDay() + 6) % 7));
export const weekStarts = (from: string, k: number) => Array.from({ length: k }, (_, i) => addDays(mondayOf(from), i * 7));

export type LoadCell = { week: string; hours: number; capacity: number; pct: number };
/** One row per resource, one cell per week, from the logged hours of `production_capacity`. */
export function capacityGrid(rows: CapacityRow[], weeks: string[]): { key: string; name: string; weekly_hours: number; cells: LoadCell[] }[] {
  const by = new Map<string, { key: string; name: string; weekly_hours: number; hours: Map<string, number> }>();
  for (const r of rows) {
    const e = by.get(r.key) ?? { key: r.key, name: r.name, weekly_hours: Number(r.weekly_hours), hours: new Map() };
    if (r.week) e.hours.set(r.week.slice(0, 10), Number(r.hours));
    by.set(r.key, e);
  }
  return [...by.values()].map((e) => ({
    key: e.key,
    name: e.name,
    weekly_hours: e.weekly_hours,
    cells: weeks.map((week) => { const hours = e.hours.get(week) ?? 0; return { week, hours, capacity: e.weekly_hours, pct: e.weekly_hours > 0 ? hours / e.weekly_hours : 0 }; }),
  }));
}

/** What a make line needs next, for the overview link. */
export const woLink = (id: string) => `/producao/ordens/${id}`;
