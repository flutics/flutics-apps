import { describe, expect, it } from 'vitest';
import { DEMO_ORDERS } from '../src/pages/overview/demo';
import { currentStage, lineResults, orderMoney, ordersAtStage, profitByProduct, stageDate } from '../src/pages/overview/model';

describe('order overview model', () => {
  const byNumber = (n: string) => DEMO_ORDERS.find((o) => o.number === n)!;

  it('line results add up to the order, freight included', () => {
    for (const o of DEMO_ORDERS) {
      const m = orderMoney(o);
      expect(m.delivery).toBeGreaterThanOrEqual(o.freight_minor - o.lines.length);
      expect(m.delivery).toBeLessThanOrEqual(o.freight_minor + o.lines.length);
      expect(m.profit).toBe(m.revenue - m.cogs - m.delivery - m.taxes);
      expect(lineResults(o).reduce((s, r) => s + r.profit, 0)).toBe(m.profit);
    }
  });

  it('flags missing unit cost instead of reporting a margin', () => {
    const r = lineResults(byNumber('PV-26-0043')).find((x) => x.line.make_policy === 'buy')!;
    expect(r.margin).toBeNull();
    expect(r.missingCost).toBe(1);
  });

  it('derives the current stage, skipping production for resale lines', () => {
    const o = byNumber('PV-26-0042');
    expect(currentStage(o.lines[1])).toBe('awaiting');
    expect(currentStage(byNumber('PV-26-0043').lines[0])).toBe('paid');
    expect(currentStage(byNumber('PV-26-0038').lines[0])).toBeNull();
  });

  it('filters by stage and dates a stage only when every line passed it', () => {
    expect(ordersAtStage(DEMO_ORDERS, 'awaiting').map((o) => o.number)).toContain('PV-26-0042');
    expect(ordersAtStage(DEMO_ORDERS, 'all')).toHaveLength(DEMO_ORDERS.length);
    expect(stageDate(byNumber('PV-26-0041'), 'paid')).not.toBeNull();
    expect(stageDate(byNumber('PV-26-0041'), 'reserved')).toBeNull();
  });

  it('ranks products by profit', () => {
    const p = profitByProduct(DEMO_ORDERS);
    expect(p.map((x) => x.profit)).toEqual([...p.map((x) => x.profit)].sort((a, b) => b - a));
  });
});
