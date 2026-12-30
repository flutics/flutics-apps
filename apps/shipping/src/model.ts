// Row shapes returned by the queries in flutics.yaml, plus the mappings that turn them into board items and charts.
import dayjs from 'dayjs';
import { t } from './i18n';
import type { BoardApi } from './kit/backend';

// bigint columns can arrive as strings.
const n = (v: unknown) => Number(v ?? 0);

export interface ShipmentRow {
  id: string; title: string; subtitle: string | null; stage: string; owner: string | null; owner_name: string | null; due_date: string | null;
  amount_minor: number | string; progress: number; flag: 'high' | 'normal' | 'low'; tags: string[] | null; custom: Record<string, string> | null;
  sales_order_ref: string | null; customer: string | null; carrier_id: string | null; carrier_name: string | null; carrier_mode: string | null;
  tracking_code: string | null; dock: string | null; pickup_at: string | null; weight_g: number | string; volumes: number; freight_minor: number | string;
  destination_city: string | null; destination_uf: string | null; shipped_at: string | null; delivered_at: string | null; issue: string | null;
}

export const OWN_FLEET = 'Own fleet';

export const shipmentApi: BoardApi<ShipmentRow> = {
  list: 'shipments_list',
  listArgs: { limit: 500 },
  create: 'create_shipment',
  move: 'move_shipment',
  patch: 'update_shipment',
  events: { query: 'shipments_events_list', idArg: 'shipment_id' },
  toItem: (r) => ({
    id: r.id, title: r.title,
    sub: [[r.destination_city, r.destination_uf].filter(Boolean).join(', '), r.carrier_name].filter(Boolean).join(' · ') || undefined,
    stage: r.stage, owner: r.owner_name ?? undefined, ownerId: r.owner ?? undefined, due: r.due_date ?? undefined,
    amount: n(r.amount_minor) || undefined, progress: r.progress, flag: r.flag === 'normal' ? undefined : r.flag, custom: r.custom ?? undefined,
    tags: [...(r.carrier_mode === 'own_fleet' ? [t(OWN_FLEET)] : []), `${r.volumes} ${t('vol.')}`, ...(r.tracking_code ? [r.tracking_code] : [])],
    fields: { [t('Customer')]: r.customer ?? '—', [t('Order')]: r.sales_order_ref ?? '—', [t('Dock')]: r.dock ?? '—', [t('Weight (kg)')]: n(r.weight_g) / 1000, ...(r.issue ? { [t('Issue')]: r.issue } : {}) },
  }),
  createArgs: (i, owner) => ({ title: i.title, stage: i.stage, owner, due_date: i.due, amount_minor: i.amount, client_ref: crypto.randomUUID() }),
  patchArgs: (p, owner) => ({ ...(p.owner !== undefined && { owner }), due_date: p.due, custom: p.custom }),
};

export interface CarrierRow { id: string; name: string; mode: string }
export interface PerfRow { name: string; delivered: number | string; on_time_pct: number | string | null; avg_days: number | string | null }
export interface DepartureRow { id: string; title: string; pickup_at: string; dock: string | null; volumes: number; destination_city: string | null; destination_uf: string | null; stage: string; carrier: string | null }
export interface DeliveryRow { id: string; title: string; customer: string | null; destination_city: string | null; destination_uf: string | null; volumes: number; stage: string; due_date: string | null }
export interface TrackingRow { source: string; status: string; occurred_at: string; location: string | null; description: string | null }

export type DepartureStatus = 'loading' | 'ready' | 'late';
/** Loaded and waiting is "ready"; anything still being prepared at or past its pickup time is late. */
export const departureStatus = (d: DepartureRow, now = dayjs()): { status: DepartureStatus; delay?: number } => {
  if (d.stage === 'coleta') return { status: 'ready' };
  const delay = now.diff(dayjs(d.pickup_at), 'minute');
  return delay > 0 ? { status: 'late', delay } : { status: 'loading' };
};

export const onTimePct = (rows: PerfRow[]) => {
  const total = rows.reduce((a, r) => a + n(r.delivered), 0);
  return total ? rows.reduce((a, r) => a + (n(r.on_time_pct) * n(r.delivered)), 0) / total : 0;
};

const sameDay = (iso: string | null, d: dayjs.Dayjs) => !!iso && dayjs(iso).isSame(d, 'day');
export const dispatchedToday = (rows: ShipmentRow[], today = dayjs()) => rows.filter((r) => sameDay(r.shipped_at, today)).length;

/** Freight in cents per kg over the shipments that have both a weight and a freight cost. */
export const freightPerKg = (rows: ShipmentRow[]) => {
  const w = rows.filter((r) => n(r.weight_g) > 0 && n(r.freight_minor) > 0);
  const kg = w.reduce((a, r) => a + n(r.weight_g) / 1000, 0);
  return kg ? w.reduce((a, r) => a + n(r.freight_minor), 0) / kg : 0;
};

export const costByCarrier = (rows: ShipmentRow[]) => {
  const names = [...new Set(rows.filter((r) => r.carrier_name).map((r) => r.carrier_name as string))];
  return names.map((label) => ({ label, value: Math.round(freightPerKg(rows.filter((r) => r.carrier_name === label))) })).filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
};

/** Last ten working days (weekends would only draw empty valleys), oldest first. */
export const workdays = (today = dayjs()) => Array.from({ length: 20 }, (_, i) => today.add(-i, 'day')).filter((d) => d.day() % 6 !== 0).slice(0, 10).reverse();
export const flow = (rows: ShipmentRow[], days = workdays()) => ({
  labels: days.map((d) => d.format('DD/MM')),
  dispatched: days.map((d) => rows.filter((r) => sameDay(r.shipped_at, d)).length),
  delivered: days.map((d) => rows.filter((r) => sameDay(r.delivered_at, d)).length),
});

export const DOCK_COLS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
export const dockHeat = (rows: ShipmentRow[]) => {
  const docks = [...new Set(rows.filter((r) => r.dock && r.pickup_at).map((r) => r.dock as string))].sort();
  return docks.map((label) => ({ label, cells: DOCK_COLS.map((_, i) => rows.filter((r) => r.dock === label && r.pickup_at && dayjs(r.pickup_at).day() === i + 1).length) }));
};

const AFTER_PACKING = ['coleta', 'transito', 'ocorrencia', 'entregue'];
const AFTER_PICKUP = ['transito', 'ocorrencia', 'entregue'];
export const funnel = (rows: ShipmentRow[]) => [
  { label: t('Shipments created'), value: rows.length },
  { label: t('Packed'), value: rows.filter((r) => AFTER_PACKING.includes(r.stage)).length },
  { label: t('Picked up'), value: rows.filter((r) => AFTER_PICKUP.includes(r.stage)).length },
  { label: t('Delivered'), value: rows.filter((r) => r.stage === 'entregue').length },
];
