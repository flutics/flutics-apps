import type { OverviewRow } from '../../src/pages/overview/model';

/** Fictional `order_overview` rows with round numbers, so tests can assert known totals. */
type Stage = { paid?: string; reserved?: string; produced?: string; shipped?: string; delivered?: string };
let n = 0;
const rows: OverviewRow[] = [];
const order = (id: string, number: string, customer: string, status: string, confirmed: string, promised: string, discount: number, lines: { code: string; name: string; policy: OverviewRow['make_policy']; qty: number; price: number; cost: number | null; freight: number; st: Stage }[]) =>
  lines.forEach((l, i) => {
    const total = l.qty * l.price;
    rows.push({
      order_id: id, number, status, currency: 'BRL', confirmed_at: confirmed, promised_date: promised, customer, order_discount_minor: discount,
      line_id: `${id}-l${++n}`, line_no: i + 1, product_code: l.code, product_name: l.name, make_policy: l.policy,
      qty: l.qty, unit_price_minor: l.price, tax_minor: Math.round(total * 0.1), line_total_minor: total, unit_cost_minor: l.cost, freight_minor: l.freight,
      paid: !!l.st.paid, paid_at: l.st.paid ?? null, reserved: !!l.st.reserved, reserved_at: l.st.reserved ?? null,
      shipped_at: l.st.shipped ?? null, delivered: !!l.st.delivered, delivered_at: l.st.delivered ?? null,
      needs_production: l.policy === 'make', produced: !!l.st.produced, produced_at: l.st.produced ?? null,
      work_order_id: l.policy === 'make' ? `wo-${n}` : null, work_order_number: l.policy === 'make' ? `OP-26-${String(n).padStart(4, '0')}` : null, work_order_stage: l.st.produced ? 'concluida' : null,
    });
  });

const PEND = { code: 'PD-AUR-40-BE', name: 'Pendente Aurora 40 cm bege', policy: 'make' as const, price: 200000, cost: 100000 };
const ARAN = { code: 'AR-LIS', name: 'Arandela Lis', policy: 'make' as const, price: 80000, cost: 40000 };
const TRIL = { code: 'BL-TR', name: 'Barra de trilho 2 m', policy: 'resell' as const, price: 40000, cost: 20000 };
const FITA = { code: 'FT-LED-5M', name: 'Fita LED 5 m 3000 K', policy: 'buy' as const, price: 20000, cost: null };

// Order A: 10 x 2000,00 pendente (cost 1000,00) + 20 x 800,00 arandela (cost 400,00), freight 1000,00 + 3000,00, tax 10%.
order('oa', 'PV-26-0001', 'Hotel Serra Azul', 'in_fulfillment', '2026-11-18T14:10:00-03:00', '2026-12-19', 0, [
  { ...PEND, qty: 10, freight: 100000, st: { paid: '2026-11-20T10:00:00-03:00', reserved: '2026-11-22T09:30:00-03:00', produced: '2026-11-28T17:00:00-03:00' } },
  { ...ARAN, qty: 20, freight: 300000, st: { paid: '2026-11-20T10:00:00-03:00' } },
]);
// Order B: shipped, waiting delivery; the resale line has no freight yet.
order('ob', 'PV-26-0002', 'Studio Vereda', 'shipped', '2026-11-12T09:00:00-03:00', '2026-12-09', 0, [
  { ...PEND, qty: 5, freight: 50000, st: { paid: '2026-11-14T11:00:00-03:00', reserved: '2026-11-15T09:00:00-03:00', shipped: '2026-12-02T08:30:00-03:00' } },
  { ...TRIL, qty: 10, freight: 0, st: { paid: '2026-11-14T11:00:00-03:00', reserved: '2026-11-15T09:00:00-03:00', shipped: '2026-12-02T08:30:00-03:00' } },
]);
// Order C: only sold; one line without a cost snapshot.
order('oc', 'PV-26-0003', 'Construtora Atlântica', 'confirmed', '2026-12-01T16:20:00-03:00', '2027-01-15', 0, [
  { ...ARAN, qty: 50, freight: 0, st: {} },
  { ...FITA, qty: 100, freight: 0, st: {} },
]);
// Order D: delivered, with a 1000,00 order-level discount.
order('od', 'PV-26-0004', 'Loja Luz & Forma', 'delivered', '2026-10-28T10:15:00-03:00', '2026-11-20', 100000, [
  { ...ARAN, qty: 10, freight: 20000, st: { paid: '2026-10-30T10:00:00-03:00', reserved: '2026-10-31T09:00:00-03:00', shipped: '2026-11-12T08:00:00-03:00', delivered: '2026-11-16T14:20:00-03:00' } },
]);

export const OVERVIEW_ROWS = rows;
