import type { OverviewLine, OverviewOrder } from './model';

// Demo rows shaped like the real tables; replaced by queries when the backend is wired.
let n = 0;
const line = (o: Partial<OverviewLine> & Pick<OverviewLine, 'product_code' | 'product_name' | 'qty' | 'unit_price_minor'>): OverviewLine => {
  const base: OverviewLine = {
    id: `l${++n}`, line_no: 1, make_policy: 'make', discount_bp: 0, tax_minor: 0, line_total_minor: 0, unit_cost_minor: null,
    paid_minor: 0, paid_at: null, reserved_pct: 0, reserved_complete_at: null, finished_qty: 0, finished_at: null,
    shipped_at: null, delivered_qty: 0, delivered_at: null, ...o,
  };
  base.line_total_minor = Math.round(base.qty * base.unit_price_minor * (1 - base.discount_bp / 10000));
  base.tax_minor = o.tax_minor ?? Math.round(base.line_total_minor * 0.12);
  return base;
};
const numbered = (ls: OverviewLine[]) => ls.map((l, i) => ({ ...l, line_no: i + 1 }));
const paid = (l: OverviewLine, at: string): OverviewLine => ({ ...l, paid_minor: l.line_total_minor, paid_at: at });
const reserved = (l: OverviewLine, at: string): OverviewLine => ({ ...l, reserved_pct: 100, reserved_complete_at: at });
const built = (l: OverviewLine, at: string): OverviewLine => ({ ...l, finished_qty: l.qty, finished_at: at });
const shipped = (l: OverviewLine, at: string): OverviewLine => ({ ...l, shipped_at: at });
const delivered = (l: OverviewLine, at: string): OverviewLine => ({ ...l, delivered_qty: l.qty, delivered_at: at });

const pendente = (q: number) => line({ product_code: 'PD-AUR-40-BE', product_name: 'Pendente Aurora 40 cm bege', qty: q, unit_price_minor: 189000, unit_cost_minor: 96500 });
const arandela = (q: number) => line({ product_code: 'AR-LIS', product_name: 'Arandela Lis', qty: q, unit_price_minor: 74000, unit_cost_minor: 38200 });
const plafon = (q: number) => line({ product_code: 'PL-DUN-60', product_name: 'Plafon Duna 60 cm', qty: q, unit_price_minor: 142000, unit_cost_minor: 71800 });
const trilho = (q: number) => line({ product_code: 'BL-TR', product_name: 'Barra de trilho 2 m', qty: q, unit_price_minor: 38500, unit_cost_minor: 21400, make_policy: 'resell' });
const fita = (q: number) => line({ product_code: 'FT-LED-5M', product_name: 'Fita LED 5 m 3000 K', qty: q, unit_price_minor: 21900, unit_cost_minor: 11300, make_policy: 'buy' });

export const DEMO_ORDERS: OverviewOrder[] = [
  { id: 'o1', number: 'PV-26-0041', customer: 'Hotel Serra Azul', status: 'in_fulfillment', currency: 'BRL', confirmed_at: '2026-11-18T14:10:00-03:00', promised_date: '2026-12-19', freight_minor: 184000,
    lines: numbered([
      reserved(paid(pendente(40), '2026-11-20T10:00:00-03:00'), '2026-11-22T09:30:00-03:00'),
      reserved(paid(arandela(60), '2026-11-20T10:00:00-03:00'), '2026-11-22T09:30:00-03:00'),
      paid(plafon(24), '2026-11-20T10:00:00-03:00'),
    ]) },
  { id: 'o2', number: 'PV-26-0042', customer: 'Studio Vereda', status: 'shipped', currency: 'BRL', confirmed_at: '2026-11-12T09:00:00-03:00', promised_date: '2026-12-09', freight_minor: 62000,
    lines: numbered([
      shipped(built(reserved(paid(pendente(8), '2026-11-14T11:00:00-03:00'), '2026-11-15T09:00:00-03:00'), '2026-11-27T17:00:00-03:00'), '2026-12-02T08:30:00-03:00'),
      shipped(reserved(paid(trilho(12), '2026-11-14T11:00:00-03:00'), '2026-11-15T09:00:00-03:00'), '2026-12-02T08:30:00-03:00'),
    ]) },
  { id: 'o3', number: 'PV-26-0043', customer: 'Construtora Atlântica', status: 'confirmed', currency: 'BRL', confirmed_at: '2026-12-01T16:20:00-03:00', promised_date: '2027-01-15', freight_minor: 310000,
    lines: numbered([plafon(80), arandela(120), { ...fita(200), unit_cost_minor: null }]) },
  { id: 'o4', number: 'PV-26-0038', customer: 'Loja Luz & Forma', status: 'delivered', currency: 'BRL', confirmed_at: '2026-10-28T10:15:00-03:00', promised_date: '2026-11-20', freight_minor: 41000,
    lines: numbered([
      delivered(shipped(built(reserved(paid(arandela(30), '2026-10-30T10:00:00-03:00'), '2026-10-31T09:00:00-03:00'), '2026-11-10T16:00:00-03:00'), '2026-11-12T08:00:00-03:00'), '2026-11-16T14:20:00-03:00'),
      delivered(shipped(reserved(paid(trilho(20), '2026-10-30T10:00:00-03:00'), '2026-10-31T09:00:00-03:00'), '2026-11-12T08:00:00-03:00'), '2026-11-16T14:20:00-03:00'),
    ]) },
  { id: 'o5', number: 'PV-26-0044', customer: 'Restaurante Maré Alta', status: 'in_fulfillment', currency: 'BRL', confirmed_at: '2026-12-02T11:40:00-03:00', promised_date: '2026-12-22', freight_minor: 48000,
    lines: numbered([
      built(reserved(pendente(14), '2026-12-03T09:00:00-03:00'), '2026-12-05T15:30:00-03:00'),
      reserved(fita(30), '2026-12-03T09:00:00-03:00'),
    ]) },
  { id: 'o6', number: 'PV-26-0040', customer: 'Casa Ipê Interiores', status: 'shipped', currency: 'BRL', confirmed_at: '2026-11-09T13:00:00-03:00', promised_date: '2026-12-04', freight_minor: 27000,
    lines: numbered([
      shipped(built(reserved(paid(plafon(6), '2026-11-11T10:00:00-03:00'), '2026-11-12T09:00:00-03:00'), '2026-11-24T12:00:00-03:00'), '2026-11-30T09:00:00-03:00'),
    ]) },
  { id: 'o7', number: 'PV-26-0045', customer: 'Clínica Horizonte', status: 'confirmed', currency: 'BRL', confirmed_at: '2026-12-04T15:05:00-03:00', promised_date: '2027-01-08', freight_minor: 36000,
    lines: numbered([paid(arandela(36), '2026-12-05T10:00:00-03:00'), paid(trilho(10), '2026-12-05T10:00:00-03:00')]) },
  { id: 'o8', number: 'PV-26-0036', customer: 'Pousada Praia Branca', status: 'delivered', currency: 'BRL', confirmed_at: '2026-10-14T09:30:00-03:00', promised_date: '2026-11-10', freight_minor: 55000,
    lines: numbered([
      delivered(shipped(built(reserved(paid(pendente(18), '2026-10-16T10:00:00-03:00'), '2026-10-17T09:00:00-03:00'), '2026-11-02T16:00:00-03:00'), '2026-11-04T08:00:00-03:00'), '2026-11-07T11:00:00-03:00'),
      delivered(shipped(built(reserved(paid(arandela(18), '2026-10-16T10:00:00-03:00'), '2026-10-17T09:00:00-03:00'), '2026-11-02T16:00:00-03:00'), '2026-11-04T08:00:00-03:00'), '2026-11-07T11:00:00-03:00'),
    ]) },
];
