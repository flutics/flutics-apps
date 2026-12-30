import { t } from './i18n';
import { localized } from './flutics-ui';

export const STATION_ORDER = ['leads', 'contact', 'negotiation', 'sold', 'billing', 'production', 'shipping', 'delivered'] as const;
export type StationKey = (typeof STATION_ORDER)[number];

export const STATION_PHASES: { title: string; keys: StationKey[]; tail?: boolean }[] = [
  { get title() { return t('Commercial'); }, keys: ['leads', 'contact', 'negotiation'] },
  { get title() { return t('Order'); }, keys: ['sold', 'billing'] },
  { get title() { return t('Operations'); }, keys: ['production', 'shipping', 'delivered'], tail: true },
];

export type StationRow = {
  station: StationKey;
  visible: boolean;
  count: number | null;
  value_minor: number | null;
  leads_count: number | null;
  threads_count: number | null;
  alerts_visible: boolean;
};

export type Station = {
  key: StationKey;
  label: string;
  visible: boolean;
  count: number | null;
  valueMinor: number | null;
  leadsCount: number | null;
  threadsCount: number | null;
  alertsVisible: boolean;
};

export type MissingPieceRow = {
  order_id: string;
  order_number: string;
  customer: string;
  item_id: string;
  sku: string;
  item_name: string;
  uom: string;
  short_qty: number | string;
};

export type MissingPiece = { sku: string; itemName: string; uom: string; shortQty: number };
export type MissingOrder = { orderId: string; orderNumber: string; customer: string; items: MissingPiece[] };

const LABEL: Record<StationKey, string> = localized({
  leads: 'Leads',
  contact: 'In contact',
  negotiation: 'In negotiation',
  sold: 'Sold',
  billing: 'To invoice',
  production: 'In production',
  shipping: 'To deliver',
  delivered: 'Delivered',
});

const toInt = (v: number | string | null | undefined) => (v == null ? null : Number(v));

export function mapStations(rows: StationRow[]): Station[] {
  const byKey = new Map(rows.map((r) => [r.station, r]));
  return STATION_ORDER.map((key) => {
    const r = byKey.get(key);
    return {
      key,
      label: LABEL[key],
      visible: r?.visible ?? false,
      count: toInt(r?.count ?? null),
      valueMinor: toInt(r?.value_minor ?? null),
      leadsCount: toInt(r?.leads_count ?? null),
      threadsCount: toInt(r?.threads_count ?? null),
      alertsVisible: r?.alerts_visible ?? false,
    };
  });
}

/** Visible station with highest count among the first seven (excludes Entregue). */
export function bottleneckKey(stations: Station[]): StationKey | null {
  const pool = stations.slice(0, 7).filter((s) => s.visible && (s.count ?? 0) > 0);
  if (!pool.length) return null;
  return pool.reduce((best, s) => ((s.count ?? 0) > (best.count ?? 0) ? s : best)).key;
}

export function contactDetail(s: Station): string | null {
  if (s.key !== 'contact' || !s.visible) return null;
  const parts: string[] = [];
  if (s.count != null) parts.push(s.count === 1 ? t('{{n}} person', { n: s.count }) : t('{{n}} people', { n: s.count }));
  if (s.leadsCount != null) parts.push(s.leadsCount === 1 ? t('{{n}} lead', { n: s.leadsCount }) : t('{{n}} leads', { n: s.leadsCount }));
  if (s.threadsCount != null) parts.push(s.threadsCount === 1 ? t('{{n}} conversation', { n: s.threadsCount }) : t('{{n}} conversations', { n: s.threadsCount }));
  if (!parts.length) return null;
  const partial = s.leadsCount == null || s.threadsCount == null;
  if (parts.length < 2 || partial) return `${parts.join(' · ')} · ${t('partial')}`;
  return parts.join(' · ');
}

/** Bar scale. Entregue accumulates for ever, so it would flatten every live queue. */
export function barScale(stations: Station[]): number {
  return stations.slice(0, 7).reduce((m, s) => (s.visible && (s.count ?? 0) > m ? (s.count ?? 0) : m), 0);
}

export function groupMissingPieces(rows: MissingPieceRow[]): MissingOrder[] {
  const orders = new Map<string, MissingOrder>();
  for (const r of rows) {
    const shortQty = Number(r.short_qty);
    if (!orders.has(r.order_id)) orders.set(r.order_id, { orderId: r.order_id, orderNumber: r.order_number, customer: r.customer, items: [] });
    orders.get(r.order_id)!.items.push({ sku: r.sku, itemName: r.item_name, uom: r.uom, shortQty });
  }
  return [...orders.values()].sort((a, b) => a.orderNumber.localeCompare(b.orderNumber, 'pt-BR'));
}