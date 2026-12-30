import { localizedList } from '../../flutics-ui';
// Order overview: one row per order line from the `order_overview` query; derivations are pure.
// "Em produção" passes when the line's work order is done; lines that are not made skip it.
export type StageKey = 'sold' | 'paid' | 'reserved' | 'production' | 'awaiting' | 'delivered';
export const STAGES: { key: StageKey; label: string }[] = localizedList([
  { key: 'sold', label: 'Sold' },
  { key: 'paid', label: 'Paid' },
  { key: 'reserved', label: 'Reserved parts' },
  { key: 'production', label: 'In production' },
  { key: 'awaiting', label: 'Awaiting delivery' },
  { key: 'delivered', label: 'Delivered' },
]);

/** Row shape of the `order_overview` query (bigint and numeric may arrive as strings). */
export type OverviewRow = {
  order_id: string;
  number: string;
  status: string;
  currency: string;
  confirmed_at: string | null;
  promised_date: string | null;
  customer: string;
  order_discount_minor: number | string;
  line_id: string;
  line_no: number | string;
  product_code: string;
  product_name: string;
  make_policy: 'make' | 'resell' | 'buy';
  qty: number | string;
  unit_price_minor: number | string;
  tax_minor: number | string;
  line_total_minor: number | string;
  unit_cost_minor: number | string | null;
  freight_minor: number | string;
  paid: boolean;
  paid_at: string | null;
  reserved: boolean;
  reserved_at: string | null;
  shipped_at: string | null;
  delivered: boolean;
  delivered_at: string | null;
  needs_production: boolean;
  produced: boolean;
  produced_at: string | null;
  work_order_id: string | null;
  work_order_number: string | null;
  work_order_stage: string | null;
};

export type OverviewLine = {
  id: string;
  line_no: number;
  product_code: string;
  product_name: string;
  make_policy: 'make' | 'resell' | 'buy';
  qty: number;
  unit_price_minor: number;
  tax_minor: number;
  line_total_minor: number;
  /** Snapshot taken at confirmation; null when the item had no cost then. */
  unit_cost_minor: number | null;
  freight_minor: number;
  paid: boolean;
  paid_at: string | null;
  reserved: boolean;
  reserved_at: string | null;
  shipped_at: string | null;
  delivered: boolean;
  delivered_at: string | null;
  needs_production: boolean;
  produced: boolean;
  produced_at: string | null;
  work_order_id: string | null;
  work_order_number: string | null;
  work_order_stage: string | null;
};

export type OverviewOrder = {
  id: string;
  number: string;
  customer: string;
  status: string;
  currency: string;
  confirmed_at: string | null;
  promised_date: string | null;
  /** Order-level discount (header), on top of line discounts. */
  discount_minor: number;
  lines: OverviewLine[];
};

/** Group the flat query rows (already ordered by order) into orders. */
export function toOrders(rows: OverviewRow[]): OverviewOrder[] {
  const by = new Map<string, OverviewOrder>();
  for (const r of rows) {
    let o = by.get(r.order_id);
    if (!o) {
      o = { id: r.order_id, number: r.number, customer: r.customer, status: r.status, currency: r.currency, confirmed_at: r.confirmed_at, promised_date: r.promised_date, discount_minor: Number(r.order_discount_minor), lines: [] };
      by.set(r.order_id, o);
    }
    o.lines.push({
      id: r.line_id, line_no: Number(r.line_no), product_code: r.product_code, product_name: r.product_name, make_policy: r.make_policy,
      qty: Number(r.qty), unit_price_minor: Number(r.unit_price_minor), tax_minor: Number(r.tax_minor), line_total_minor: Number(r.line_total_minor),
      unit_cost_minor: r.unit_cost_minor == null ? null : Number(r.unit_cost_minor), freight_minor: Number(r.freight_minor),
      paid: r.paid, paid_at: r.paid_at, reserved: r.reserved, reserved_at: r.reserved_at, shipped_at: r.shipped_at, delivered: r.delivered, delivered_at: r.delivered_at,
      needs_production: !!r.needs_production, produced: !!r.produced, produced_at: r.produced_at, work_order_id: r.work_order_id, work_order_number: r.work_order_number, work_order_stage: r.work_order_stage,
    });
  }
  return [...by.values()];
}

export type StageState = 'done' | 'pending';

export function lineStages(l: OverviewLine): Record<StageKey, StageState> {
  const yes = (b: boolean): StageState => (b ? 'done' : 'pending');
  return { sold: 'done', paid: yes(l.paid), reserved: yes(l.reserved), production: yes(!l.needs_production || l.produced || !!l.shipped_at || l.delivered), awaiting: yes(!!l.shipped_at || l.delivered), delivered: yes(l.delivered) };
}

/** First stage a line still has to pass, with shipped-not-delivered counted as waiting; null when delivered. */
export function currentStage(l: OverviewLine): StageKey | null {
  const s = lineStages(l);
  const first = STAGES.find((x) => s[x.key] === 'pending')?.key ?? null;
  return first === 'delivered' ? 'awaiting' : first;
}

/** Share of lines (0..1) that passed each stage. */
export function orderProgress(o: OverviewOrder): Record<StageKey, number> {
  const out = {} as Record<StageKey, number>;
  for (const { key } of STAGES) out[key] = o.lines.filter((l) => lineStages(l)[key] === 'done').length / (o.lines.length || 1);
  return out;
}

export function ordersAtStage(orders: OverviewOrder[], stage: StageKey | 'all'): OverviewOrder[] {
  if (stage === 'all') return orders;
  return orders.filter((o) => o.lines.some((l) => (currentStage(l) ?? 'delivered') === stage));
}

/** Latest date at which every line passed the stage; null while any line has not or the date was not recorded. */
export function stageDate(o: OverviewOrder, key: StageKey): string | null {
  if (o.lines.some((l) => lineStages(l)[key] === 'pending')) return null;
  const dates = o.lines.map((l) => ({ sold: o.confirmed_at, paid: l.paid_at, reserved: l.reserved_at, production: l.produced_at, awaiting: l.shipped_at, delivered: l.delivered_at })[key]);
  const real = dates.filter((d): d is string => !!d).sort();
  return real.length ? real[real.length - 1] : null;
}

export type Money = { revenue: number; cogs: number; delivery: number; taxes: number; profit: number; margin: number | null; missingCost: number };
export type LineResult = Money & { line: OverviewLine; unitMargin: number | null };

const pct = (profit: number, revenue: number) => (revenue > 0 ? profit / revenue : null);

/** Per-line result; freight is the line's share of its shipments, so line results add up to the order's. */
export function lineResults(o: OverviewOrder): LineResult[] {
  return o.lines.map((line) => {
    const known = line.unit_cost_minor != null;
    const cogs = Math.round((line.unit_cost_minor ?? 0) * line.qty);
    const delivery = line.freight_minor;
    const profit = line.line_total_minor - cogs - delivery - line.tax_minor;
    return {
      line,
      revenue: line.line_total_minor,
      cogs,
      delivery,
      taxes: line.tax_minor,
      profit,
      margin: known ? pct(profit, line.line_total_minor) : null,
      missingCost: known ? 0 : 1,
      unitMargin: known ? line.line_total_minor / line.qty - (line.unit_cost_minor as number) : null,
    };
  });
}

export function sumMoney(rows: Money[]): Money {
  const m = rows.reduce(
    (a, r) => ({ revenue: a.revenue + r.revenue, cogs: a.cogs + r.cogs, delivery: a.delivery + r.delivery, taxes: a.taxes + r.taxes, profit: a.profit + r.profit, missingCost: a.missingCost + r.missingCost }),
    { revenue: 0, cogs: 0, delivery: 0, taxes: 0, profit: 0, missingCost: 0 },
  );
  return { ...m, margin: pct(m.profit, m.revenue) };
}

// shortcut: the order-level discount reduces order revenue and profit but is not spread over lines, so per-product totals ignore it; spread it by revenue if products need it.
export function orderMoney(o: OverviewOrder): Money {
  const m = sumMoney(lineResults(o));
  const revenue = m.revenue - o.discount_minor;
  const profit = m.profit - o.discount_minor;
  return { ...m, revenue, profit, margin: pct(profit, revenue) };
}

export type ProductResult = Money & { code: string; name: string; qty: number };
export function profitByProduct(orders: OverviewOrder[]): ProductResult[] {
  const by = new Map<string, LineResult[]>();
  for (const o of orders) for (const r of lineResults(o)) by.set(r.line.product_code, [...(by.get(r.line.product_code) ?? []), r]);
  return [...by.values()]
    .map((rs) => ({ ...sumMoney(rs), code: rs[0].line.product_code, name: rs[0].line.product_name, qty: rs.reduce((s, r) => s + r.line.qty, 0) }))
    .sort((a, b) => b.profit - a.profit);
}
