import { describe, expect, it } from 'vitest';
import { OVERVIEW_ROWS } from './fixtures/overviewRows';
import { currentStage, lineStages, lineResults, orderMoney, orderProgress, ordersAtStage, profitByProduct, stageDate, toOrders } from '../src/pages/overview/model';

describe('order overview model', () => {
  const orders = toOrders(OVERVIEW_ROWS);
  const lineStagesOf = (n: string, i: number) => lineStages(byNumber(n).lines[i]);
  const byNumber = (n: string) => orders.find((o) => o.number === n)!;

  it('groups rows into orders and reads string numbers', () => {
    expect(orders.map((o) => [o.number, o.lines.length])).toEqual([['PV-26-0001', 2], ['PV-26-0002', 2], ['PV-26-0003', 2], ['PV-26-0004', 1]]);
    const [row] = OVERVIEW_ROWS;
    expect(toOrders([{ ...row, order_discount_minor: '0', qty: '10.0000', unit_cost_minor: '100000', freight_minor: '100000' }])[0].lines[0]).toMatchObject({ qty: 10, unit_cost_minor: 100000, freight_minor: 100000 });
  });

  it('computes known order totals', () => {
    const m = orderMoney(byNumber('PV-26-0001'));
    expect(m).toMatchObject({ revenue: 3_600_000, cogs: 1_800_000, delivery: 400_000, taxes: 360_000, profit: 1_040_000, missingCost: 0 });
    expect(m.margin).toBeCloseTo(1_040_000 / 3_600_000, 6);
    const [a, b] = lineResults(byNumber('PV-26-0001'));
    expect([a.profit, b.profit]).toEqual([700_000, 340_000]);
    expect(a.unitMargin).toBe(100_000);
  });

  it('subtracts the order-level discount from revenue and profit', () => {
    // 10 x 800,00 = 8000,00 revenue - 1000,00 discount; cost 4000,00, freight 200,00, tax 800,00.
    const m = orderMoney(byNumber('PV-26-0004'));
    expect(m).toMatchObject({ revenue: 700_000, cogs: 400_000, delivery: 20_000, taxes: 80_000, profit: 200_000 });
    expect(m.margin).toBeCloseTo(200_000 / 700_000, 6);
  });

  it('flags a missing cost instead of reporting a margin', () => {
    const r = lineResults(byNumber('PV-26-0003')).find((x) => x.line.make_policy === 'buy')!;
    expect(r.margin).toBeNull();
    expect(r.unitMargin).toBeNull();
    expect(orderMoney(byNumber('PV-26-0003')).missingCost).toBe(1);
  });

  it('derives stages, passing production for lines that are not made or are already produced or shipped', () => {
    expect(orderProgress(byNumber('PV-26-0001'))).toEqual({ sold: 1, paid: 1, reserved: 0.5, production: 0.5, awaiting: 0, delivered: 0 });
    expect(currentStage(byNumber('PV-26-0001').lines[0])).toBe('awaiting');
    expect(currentStage(byNumber('PV-26-0001').lines[1])).toBe('reserved');
    expect(currentStage(byNumber('PV-26-0003').lines[0])).toBe('paid');
    expect(orderProgress(byNumber('PV-26-0003')).production).toBe(0.5);
    expect(orderProgress(byNumber('PV-26-0002')).production).toBe(1);
    expect(stageDate(byNumber('PV-26-0002'), 'production')).toBeNull();
    expect(lineStagesOf('PV-26-0001', 1).production).toBe('pending');
    expect(currentStage(byNumber('PV-26-0002').lines[1])).toBe('awaiting');
    expect(currentStage(byNumber('PV-26-0004').lines[0])).toBeNull();
  });

  it('filters by stage and dates a stage only when every line passed it', () => {
    expect(ordersAtStage(orders, 'awaiting').map((o) => o.number)).toEqual(['PV-26-0001', 'PV-26-0002']);
    expect(ordersAtStage(orders, 'paid').map((o) => o.number)).toEqual(['PV-26-0003']);
    expect(ordersAtStage(orders, 'all')).toHaveLength(4);
    expect(stageDate(byNumber('PV-26-0001'), 'paid')).toBe('2026-11-20T10:00:00-03:00');
    expect(stageDate(byNumber('PV-26-0001'), 'reserved')).toBeNull();
  });

  it('sums profit per product, best first', () => {
    const p = profitByProduct(orders);
    const aran = p.find((x) => x.code === 'AR-LIS')!;
    expect(aran).toMatchObject({ qty: 80, revenue: 6_400_000 + 0, delivery: 320_000 });
    expect(p.map((x) => x.profit)).toEqual([...p.map((x) => x.profit)].sort((a, b) => b - a));
  });
});
