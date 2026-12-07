import { describe, expect, it } from 'vitest';
import { capacityGrid, delayDays, filterWorkOrders, isLate, mondayOf, toCost, toWorkOrder, unitMargin, weekStarts, type WorkOrderRow } from '../src/pages/production/model';

const row = (o: Partial<WorkOrderRow> = {}): WorkOrderRow => ({
  work_order_id: 'w1', number: 'OP-26-0001', title: 'Pendente Aurora', product: 'Pendente Aurora 40 cm', customer: 'Hotel Serra Azul', order_number: 'PV-26-0001',
  sales_order_id: 'o1', sales_order_line_id: 'l1', stage: 'producao', qty: '10.0000', produced_qty: '0', scrap_qty: '0', due_date: null,
  planned_start: '2026-11-02', planned_end: '2026-11-10', actual_start: '2026-11-03', actual_end: null, released_at: null, qc_at: null, created_at: '2026-11-01T10:00:00Z',
  unit_cost_minor: null, cost_total_minor: null, line_total_minor: '2000000', line_qty: '10', ...o,
});

describe('production model', () => {
  it('maps stages to statuses and the line total to a unit price', () => {
    expect(toWorkOrder(row({ stage: 'inspecao' })).status).toBe('qc');
    expect(toWorkOrder(row({ stage: 'concluida' })).status).toBe('done');
    expect(toWorkOrder(row()).line_unit_price_minor).toBe(200_000);
    expect(toWorkOrder(row({ sales_order_id: null, line_total_minor: null, line_qty: null })).line_unit_price_minor).toBeNull();
  });

  it('reads cost rows and computes the unit margin only with price and cost', () => {
    const c = toCost({ frozen: true, produced_qty: '10', materials_minor: '30000', labor_minor: '9000', machine_minor: '4500', overhead_minor: '2500', total_minor: '46000', unit_cost_minor: '4600' })!;
    expect(c).toMatchObject({ total: 46000, perUnit: 4600, frozen: true });
    expect(unitMargin(200_000, c.perUnit)).toBe(195_400);
    expect(unitMargin(null, 4600)).toBeNull();
    expect(unitMargin(200_000, null)).toBeNull();
    expect(toCost(undefined)).toBeNull();
  });

  it('flags only open work orders past their planned end as late', () => {
    const w = toWorkOrder(row());
    expect(isLate(w, '2026-11-11')).toBe(true);
    expect(isLate(w, '2026-11-10')).toBe(false);
    expect(isLate(toWorkOrder(row({ stage: 'concluida', actual_end: '2026-11-12' })), '2026-12-01')).toBe(false);
    expect(delayDays(w, '2026-11-12')).toBe(2);
    expect(delayDays(toWorkOrder(row({ stage: 'concluida', actual_end: '2026-11-08' })), '2026-12-01')).toBe(-2);
  });

  it('filters by status, product, late and text', () => {
    const a = toWorkOrder(row());
    const b = toWorkOrder(row({ work_order_id: 'w2', number: 'OP-26-0002', product: 'Arandela Lis', customer: 'Studio Vereda', stage: 'planejada', planned_end: '2027-01-01' }));
    const f = { status: 'all', q: '', product: '', lateOnly: false } as const;
    expect(filterWorkOrders([a, b], f, '2026-12-01')).toHaveLength(2);
    expect(filterWorkOrders([a, b], { ...f, status: 'planned' }, '2026-12-01').map((w) => w.number)).toEqual(['OP-26-0002']);
    expect(filterWorkOrders([a, b], { ...f, lateOnly: true }, '2026-12-01').map((w) => w.number)).toEqual(['OP-26-0001']);
    expect(filterWorkOrders([a, b], { ...f, q: 'vereda' }, '2026-12-01').map((w) => w.number)).toEqual(['OP-26-0002']);
    expect(filterWorkOrders([a, b], { ...f, product: 'Arandela Lis' }, '2026-12-01')).toHaveLength(1);
  });

  it('builds the capacity grid from logged hours per week', () => {
    expect(mondayOf('2026-11-12')).toBe('2026-11-09');
    const weeks = weekStarts('2026-11-09', 2);
    expect(weeks).toEqual(['2026-11-09', '2026-11-16']);
    const [r] = capacityGrid([{ key: 'cut', name: 'Corte', weekly_hours: '40', week: '2026-11-09', hours: '50' }, { key: 'cut', name: 'Corte', weekly_hours: '40', week: null, hours: '0' }], weeks);
    expect(r.cells.map((c) => [c.hours, c.pct])).toEqual([[50, 1.25], [0, 0]]);
  });
});
