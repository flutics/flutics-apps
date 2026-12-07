// Order overview: row shapes mirror the real tables, derivations are pure so they can move to queries later.
export type StageKey = 'sold' | 'paid' | 'reserved' | 'production' | 'awaiting' | 'delivered';
export const STAGES: { key: StageKey; label: string }[] = [
  { key: 'sold', label: 'Vendido' },
  { key: 'paid', label: 'Pago' },
  { key: 'reserved', label: 'Peças reservadas' },
  { key: 'production', label: 'Em produção' },
  { key: 'awaiting', label: 'Aguardando entrega' },
  { key: 'delivered', label: 'Entregue' },
];

export type OverviewLine = {
  id: string;
  line_no: number;
  product_code: string;
  product_name: string;
  make_policy: 'make' | 'resell' | 'buy';
  qty: number;
  unit_price_minor: number;
  discount_bp: number;
  tax_minor: number;
  line_total_minor: number;
  /** items.std_cost_minor of the product's stock item; sales_order_lines has no cost column yet. */
  unit_cost_minor: number | null;
  paid_minor: number; // billing order_billing_v1
  paid_at: string | null;
  reserved_pct: number; // line_status.reserved_pct
  reserved_complete_at: string | null; // line_progress_v1
  finished_qty: number; // line_progress_v1
  finished_at: string | null;
  shipped_at: string | null;
  delivered_qty: number; // sales_order_lines
  delivered_at: string | null;
};

export type OverviewOrder = {
  id: string;
  number: string;
  customer: string;
  status: string;
  currency: string;
  confirmed_at: string;
  promised_date: string | null;
  freight_minor: number; // shipping shipments.freight_minor, joined by sales_order_ref
  lines: OverviewLine[];
};

export type StageState = 'done' | 'pending' | 'skipped';

export function lineStages(l: OverviewLine): Record<StageKey, StageState> {
  const yes = (b: boolean): StageState => (b ? 'done' : 'pending');
  return {
    sold: 'done',
    paid: yes(l.paid_minor >= l.line_total_minor),
    reserved: yes(l.reserved_pct >= 100),
    production: l.make_policy === 'make' ? yes(l.finished_qty >= l.qty) : 'skipped',
    awaiting: yes(!!l.shipped_at || l.delivered_qty >= l.qty),
    delivered: yes(l.delivered_qty >= l.qty),
  };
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
  for (const { key } of STAGES) out[key] = o.lines.filter((l) => lineStages(l)[key] !== 'pending').length / (o.lines.length || 1);
  return out;
}

export function ordersAtStage(orders: OverviewOrder[], stage: StageKey | 'all'): OverviewOrder[] {
  if (stage === 'all') return orders;
  return orders.filter((o) => o.lines.some((l) => (currentStage(l) ?? 'delivered') === stage));
}

/** Latest date at which every line passed the stage; null while any line has not. */
export function stageDate(o: OverviewOrder, key: StageKey): string | null {
  if (o.lines.some((l) => lineStages(l)[key] === 'pending')) return null;
  const dates: (string | null)[] = o.lines.map((l) => ({ sold: o.confirmed_at, paid: l.paid_at, reserved: l.reserved_complete_at, production: l.finished_at, awaiting: l.shipped_at, delivered: l.delivered_at })[key]);
  const real = dates.filter((d): d is string => !!d).sort();
  return real.length ? real[real.length - 1] : null;
}

export type Money = { revenue: number; cogs: number; delivery: number; taxes: number; profit: number; margin: number | null; missingCost: number };
export type LineResult = Money & { line: OverviewLine; unitMargin: number | null };

const pct = (profit: number, revenue: number) => (revenue > 0 ? profit / revenue : null);

/** Per-line result; the order's freight is spread by revenue so line results add up to the order's. */
export function lineResults(o: OverviewOrder): LineResult[] {
  const total = o.lines.reduce((s, l) => s + l.line_total_minor, 0);
  return o.lines.map((line) => {
    const known = line.unit_cost_minor != null;
    const cogs = Math.round((line.unit_cost_minor ?? 0) * line.qty);
    const delivery = total > 0 ? Math.round((o.freight_minor * line.line_total_minor) / total) : 0;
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

export const orderMoney = (o: OverviewOrder): Money => sumMoney(lineResults(o));

export type ProductResult = Money & { code: string; name: string; qty: number };
export function profitByProduct(orders: OverviewOrder[]): ProductResult[] {
  const by = new Map<string, LineResult[]>();
  for (const o of orders) for (const r of lineResults(o)) by.set(r.line.product_code, [...(by.get(r.line.product_code) ?? []), r]);
  return [...by.values()]
    .map((rs) => ({ ...sumMoney(rs), code: rs[0].line.product_code, name: rs[0].line.product_name, qty: rs.reduce((s, r) => s + r.line.qty, 0) }))
    .sort((a, b) => b.profit - a.profit);
}
