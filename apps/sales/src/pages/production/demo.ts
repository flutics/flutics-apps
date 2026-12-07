import { DEMO_ORDERS } from '../overview/demo';
import { addDays, type MachineEntry, type MaterialLine, type ResourceKey, type WoStatus, type WorkOrder } from './model';

// Demo rows shaped like the planned tables; replaced by queries when the backend is wired. People are roles, not individuals.
export const TODAY = '2026-12-07';

type Bom = [code: string, name: string, uom: string, perUnit: number, unitCost: number];
type Spec = { bom: Bom[]; hours: Record<ResourceKey, number>; machine: [name: string, perUnit: number, rate: number][] };
const SPECS: Record<string, Spec> = {
  'PD-AUR-40-BE': {
    bom: [['ALU-2MM', 'Chapa de alumínio 2 mm', 'm²', 1.8, 14800], ['DIF-OPAL', 'Difusor acrílico opal', 'un', 1, 9200], ['SOQ-E27', 'Soquete E27 cerâmico', 'un', 1, 2400], ['CAB-PP', 'Cabo PP 2×0,75', 'm', 2, 780], ['LED-12W', 'Módulo LED 12 W', 'un', 1, 11500], ['TIN-BEGE', 'Tinta em pó bege', 'kg', 0.3, 6200], ['EMB-IND', 'Embalagem individual', 'un', 1, 2100]],
    hours: { cut: 0.8, assembly: 2.4, paint: 0.4, qc: 0.4 },
    machine: [['Laser de corte', 0.5, 12000], ['Estufa de pintura', 0.4, 8000]],
  },
  'AR-LIS': {
    bom: [['ALU-2MM', 'Chapa de alumínio 2 mm', 'm²', 0.5, 14800], ['DIF-OPAL', 'Difusor acrílico opal', 'un', 1, 9200], ['LED-12W', 'Módulo LED 12 W', 'un', 1, 11500], ['TIN-BEGE', 'Tinta em pó bege', 'kg', 0.1, 6200], ['EMB-IND', 'Embalagem individual', 'un', 1, 2100]],
    hours: { cut: 0.2, assembly: 0.6, paint: 0.1, qc: 0.1 },
    machine: [['Laser de corte', 0.2, 12000]],
  },
  'PL-DUN-60': {
    bom: [['ALU-2MM', 'Chapa de alumínio 2 mm', 'm²', 1, 14800], ['DIF-OPAL', 'Difusor acrílico opal', 'un', 2, 9200], ['LED-12W', 'Módulo LED 12 W', 'un', 1, 11500], ['TIN-BEGE', 'Tinta em pó bege', 'kg', 0.2, 6200], ['EMB-IND', 'Embalagem individual', 'un', 1, 2100]],
    hours: { cut: 0.5, assembly: 1.4, paint: 0.3, qc: 0.2 },
    machine: [['Laser de corte', 0.3, 12000], ['Estufa de pintura', 0.3, 8000]],
  },
};
const STEP: Record<ResourceKey, { step: string; people: string[]; rate: number }> = {
  cut: { step: 'Corte e dobra', people: ['Operador de corte 1'], rate: 7200 },
  assembly: { step: 'Montagem', people: ['Montador 1', 'Montador 2'], rate: 6500 },
  paint: { step: 'Pintura', people: ['Pintor 1'], rate: 6800 },
  qc: { step: 'Qualidade', people: ['Inspetor 1'], rate: 7000 },
};
const OVERHEAD_RATE = 1700; // per labor hour
const SCRAP = 1.02;
const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

type Opts = { order: string | null; line?: number; product: string; qty: number; status: WoStatus; produced: number; plan: [string, string]; actual?: [string, string | null] };
let seq = 100;
function wo(o: Opts): WorkOrder {
  const spec = SPECS[o.product];
  const ord = o.order ? DEMO_ORDERS.find((x) => x.number === o.order)! : null;
  const ln = ord ? ord.lines[(o.line ?? 1) - 1] : null;
  if (ln && ln.product_code !== o.product) throw new Error(`demo: ${o.order} line ${o.line} is ${ln.product_code}`);
  const n = ++seq;
  const f = o.produced / o.qty;
  const started = o.status !== 'planned' && o.status !== 'released';
  const [aStart, aEnd] = o.actual ?? [null, null];
  const hasStep = (r: ResourceKey) => started && (r !== 'qc' || o.status === 'qc' || o.status === 'done') && (r !== 'paint' || f >= 0.5);
  const d1 = aStart ?? o.plan[0];
  const d2 = aEnd ?? (TODAY < o.plan[1] ? TODAY : o.plan[1]);

  const materials: MaterialLine[] = spec.bom.map(([code, name, uom, per, cost], i) => ({
    id: `w${n}-m${i}`, item_code: code, item_name: name, uom, reserved_qty: r2(per * o.qty), consumed_qty: started ? r2(per * o.qty * f * SCRAP) : 0, unit_cost_minor: cost,
  }));
  const labor = (Object.keys(STEP) as ResourceKey[]).filter(hasStep).flatMap((r) => {
    const total = r1(spec.hours[r] * o.produced * 1.05);
    const { step, people, rate } = STEP[r];
    return people.map((person, i) => ({ id: `w${n}-l${r}${i}`, person, step, work_date: i === 0 ? d1 : d2, hours: r1(total / people.length), rate_minor: rate }));
  });
  const laborHours = labor.reduce((s, l) => s + l.hours, 0);
  const machine: MachineEntry[] = started
    ? [
        ...spec.machine.map(([resource, per, rate], i): MachineEntry => ({ id: `w${n}-q${i}`, resource, kind: 'machine', hours: r1(per * o.produced), rate_minor: rate })),
        { id: `w${n}-oh`, resource: 'Custos indiretos da fábrica', kind: 'overhead', hours: r1(laborHours), rate_minor: OVERHEAD_RATE },
      ]
    : [];
  return {
    id: `w${n}`, number: `OP-26-0${n}`, order_id: ord?.id ?? null, order_number: o.order, order_line_id: ln?.id ?? null, customer: ord?.customer ?? null,
    product_code: o.product, product_name: ln?.product_name ?? 'Pendente Aurora 40 cm bege', qty: o.qty, produced_qty: o.produced, status: o.status,
    planned_start: o.plan[0], planned_end: o.plan[1], actual_start: aStart, actual_end: aEnd,
    created_at: addDays(o.plan[0], -7), released_at: o.status === 'planned' ? null : addDays(o.plan[0], -2),
    qc_at: o.status === 'qc' ? '2026-12-04' : o.status === 'done' && aEnd ? addDays(aEnd, -1) : null,
    planned_hours: (Object.keys(STEP) as ResourceKey[]).map((r) => ({ resource: r, hours: r1(spec.hours[r] * o.qty) })),
    materials, labor, machine,
  };
}

export const DEMO_WORK_ORDERS: WorkOrder[] = [
  wo({ order: 'PV-26-0041', line: 1, product: 'PD-AUR-40-BE', qty: 40, status: 'in_production', produced: 24, plan: ['2026-11-30', '2026-12-12'], actual: ['2026-11-30', null] }),
  wo({ order: 'PV-26-0041', line: 2, product: 'AR-LIS', qty: 60, status: 'qc', produced: 60, plan: ['2026-11-25', '2026-12-05'], actual: ['2026-11-26', null] }),
  wo({ order: 'PV-26-0041', line: 3, product: 'PL-DUN-60', qty: 24, status: 'planned', produced: 0, plan: ['2026-12-14', '2026-12-18'] }),
  wo({ order: 'PV-26-0042', line: 1, product: 'PD-AUR-40-BE', qty: 8, status: 'done', produced: 8, plan: ['2026-11-17', '2026-11-27'], actual: ['2026-11-18', '2026-11-27'] }),
  wo({ order: 'PV-26-0043', line: 1, product: 'PL-DUN-60', qty: 80, status: 'planned', produced: 0, plan: ['2026-12-21', '2027-01-08'] }),
  wo({ order: 'PV-26-0043', line: 2, product: 'AR-LIS', qty: 120, status: 'planned', produced: 0, plan: ['2026-12-28', '2027-01-09'] }),
  wo({ order: 'PV-26-0038', line: 1, product: 'AR-LIS', qty: 30, status: 'done', produced: 30, plan: ['2026-11-03', '2026-11-10'], actual: ['2026-11-03', '2026-11-10'] }),
  wo({ order: 'PV-26-0044', line: 1, product: 'PD-AUR-40-BE', qty: 14, status: 'done', produced: 14, plan: ['2026-12-03', '2026-12-05'], actual: ['2026-12-03', '2026-12-05'] }),
  wo({ order: 'PV-26-0040', line: 1, product: 'PL-DUN-60', qty: 6, status: 'done', produced: 6, plan: ['2026-11-18', '2026-11-24'], actual: ['2026-11-19', '2026-11-24'] }),
  wo({ order: 'PV-26-0045', line: 1, product: 'AR-LIS', qty: 36, status: 'released', produced: 0, plan: ['2026-12-10', '2026-12-16'] }),
  wo({ order: 'PV-26-0036', line: 1, product: 'PD-AUR-40-BE', qty: 18, status: 'done', produced: 18, plan: ['2026-10-26', '2026-11-02'], actual: ['2026-10-27', '2026-11-02'] }),
  wo({ order: 'PV-26-0036', line: 2, product: 'AR-LIS', qty: 18, status: 'done', produced: 18, plan: ['2026-10-28', '2026-11-02'], actual: ['2026-10-28', '2026-11-02'] }),
  wo({ order: null, product: 'PD-AUR-40-BE', qty: 30, status: 'released', produced: 0, plan: ['2026-12-07', '2026-12-11'] }),
];
