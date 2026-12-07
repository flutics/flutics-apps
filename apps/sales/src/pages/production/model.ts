// Production work orders: row shapes mirror the planned tables (docs/production-plan.md); derivations are pure so they can move to queries later.
export type WoStatus = 'planned' | 'released' | 'in_production' | 'qc' | 'done';
export const WO_STATUS: { key: WoStatus; label: string }[] = [
  { key: 'planned', label: 'Planejada' },
  { key: 'released', label: 'Liberada' },
  { key: 'in_production', label: 'Em produção' },
  { key: 'qc', label: 'Qualidade' },
  { key: 'done', label: 'Concluída' },
];
export const woStatusLabel = (s: WoStatus) => WO_STATUS.find((x) => x.key === s)!.label;

export type ResourceKey = 'cut' | 'assembly' | 'paint' | 'qc';
export const RESOURCES: { key: ResourceKey; label: string; weekly_hours: number }[] = [
  { key: 'cut', label: 'Corte e dobra', weekly_hours: 60 },
  { key: 'assembly', label: 'Montagem', weekly_hours: 80 },
  { key: 'paint', label: 'Pintura', weekly_hours: 40 },
  { key: 'qc', label: 'Qualidade', weekly_hours: 30 },
];

export type MaterialLine = {
  id: string;
  item_code: string; // inventory items.code
  item_name: string;
  uom: string;
  reserved_qty: number; // inventory reservation for this work order
  consumed_qty: number; // inventory movement kind=issue
  unit_cost_minor: number; // items.std_cost_minor at issue time
};
export type LaborEntry = { id: string; person: string; step: string; work_date: string; hours: number; rate_minor: number };
export type MachineEntry = { id: string; resource: string; kind: 'machine' | 'overhead'; hours: number; rate_minor: number };

export type WorkOrder = {
  id: string;
  number: string;
  order_id: string | null; // null = build to stock
  order_number: string | null;
  order_line_id: string | null;
  customer: string | null;
  product_code: string;
  product_name: string;
  qty: number;
  produced_qty: number;
  status: WoStatus;
  planned_start: string; // YYYY-MM-DD
  planned_end: string;
  actual_start: string | null;
  actual_end: string | null;
  created_at: string;
  released_at: string | null;
  qc_at: string | null;
  planned_hours: { resource: ResourceKey; hours: number }[];
  materials: MaterialLine[];
  labor: LaborEntry[];
  machine: MachineEntry[];
};

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const addDays = (d: string, n: number) => new Date(ms(d) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((ms(b) - ms(a)) / DAY);

export type Cost = { materials: number; labor: number; machine: number; total: number; reservedValue: number; perUnit: number | null };
export function costOf(wo: WorkOrder): Cost {
  const materials = Math.round(wo.materials.reduce((s, m) => s + m.consumed_qty * m.unit_cost_minor, 0));
  const reservedValue = Math.round(wo.materials.reduce((s, m) => s + Math.max(m.reserved_qty - m.consumed_qty, 0) * m.unit_cost_minor, 0));
  const labor = Math.round(wo.labor.reduce((s, l) => s + l.hours * l.rate_minor, 0));
  const machine = Math.round(wo.machine.reduce((s, m) => s + m.hours * m.rate_minor, 0));
  const total = materials + labor + machine;
  return { materials, labor, machine, total, reservedValue, perUnit: wo.produced_qty > 0 ? Math.round(total / wo.produced_qty) : null };
}

/** Open and past its planned end. */
export const isLate = (wo: WorkOrder, today: string) => wo.status !== 'done' && wo.planned_end < today;
/** Days the work order finished (or is finishing) after plan; negative when early. */
export const delayDays = (wo: WorkOrder, today: string) => daysBetween(wo.planned_end, wo.actual_end ?? (wo.status === 'done' ? wo.planned_end : today));

/** What the order overview reads for its "Em produção" stage. */
export function lineProduction(wo: WorkOrder): { finished_qty: number; finished_at: string | null } {
  return wo.status === 'done' ? { finished_qty: wo.produced_qty, finished_at: wo.actual_end } : { finished_qty: 0, finished_at: null };
}
export const workOrderForLine = (wos: WorkOrder[], lineId: string) => wos.find((w) => w.order_line_id === lineId) ?? null;

export type WoFilter = { status: WoStatus | 'all'; q: string; product: string; lateOnly: boolean };
export function filterWorkOrders(wos: WorkOrder[], f: WoFilter, today: string): WorkOrder[] {
  const q = f.q.trim().toLowerCase();
  return wos.filter(
    (w) =>
      (f.status === 'all' || w.status === f.status) &&
      (!f.product || w.product_code === f.product) &&
      (!f.lateOnly || isLate(w, today)) &&
      (!q || [w.number, w.order_number ?? '', w.customer ?? '', w.product_name].some((t) => t.toLowerCase().includes(q))),
  );
}

export const mondayOf = (d: string) => addDays(d, -((new Date(ms(d)).getUTCDay() + 6) % 7));
export const weekStarts = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(mondayOf(from), i * 7));

/** Planned hours spread evenly over the calendar days of the work order (actual dates once done). */
// shortcut: weekends count as working days, replace with the shop calendar when the backend has one.
export function hoursInWeek(wo: WorkOrder, resource: ResourceKey, week: string): number {
  const start = wo.actual_end && wo.actual_start ? wo.actual_start : wo.planned_start;
  const end = wo.actual_end ?? wo.planned_end;
  const total = daysBetween(start, end) + 1;
  const from = Math.max(ms(start), ms(week));
  const to = Math.min(ms(end), ms(addDays(week, 6)));
  const days = to >= from ? Math.round((to - from) / DAY) + 1 : 0;
  const hours = wo.planned_hours.find((h) => h.resource === resource)?.hours ?? 0;
  return (hours * days) / total;
}

export type LoadCell = { week: string; hours: number; capacity: number; pct: number };
export function weeklyLoad(wos: WorkOrder[], weeks: string[]): { resource: (typeof RESOURCES)[number]; cells: LoadCell[] }[] {
  return RESOURCES.map((resource) => ({
    resource,
    cells: weeks.map((week) => {
      const hours = wos.reduce((s, w) => s + hoursInWeek(w, resource.key, week), 0);
      return { week, hours, capacity: resource.weekly_hours, pct: hours / resource.weekly_hours };
    }),
  }));
}
