import { describe, expect, it } from 'vitest';
import { DEMO_ORDERS } from '../src/pages/overview/demo';
import { DEMO_WORK_ORDERS as WOS, TODAY } from '../src/pages/production/demo';
import { RESOURCES, costOf, delayDays, filterWorkOrders, hoursInWeek, isLate, lineProduction, weekStarts, weeklyLoad, workOrderForLine } from '../src/pages/production/model';

describe('production model', () => {
  it('every make line has one work order and resale or bought lines have none', () => {
    for (const o of DEMO_ORDERS) for (const l of o.lines) {
      expect(workOrderForLine(WOS, l.id) !== null, `${o.number} ${l.product_code}`).toBe(l.make_policy === 'make');
    }
    expect(new Set(WOS.map((w) => w.order_line_id).filter(Boolean)).size).toBe(WOS.filter((w) => w.order_line_id).length);
  });

  it('feeds the overview production stage: done work orders match the line, open ones leave it pending', () => {
    for (const o of DEMO_ORDERS) for (const l of o.lines) {
      const w = workOrderForLine(WOS, l.id);
      if (!w) continue;
      const p = lineProduction(w);
      expect(p.finished_qty, `${o.number} ${l.product_code}`).toBe(l.finished_qty);
      expect(p.finished_at?.slice(0, 10) ?? null).toBe(l.finished_at?.slice(0, 10) ?? null);
    }
  });

  it('cost per unit of finished work orders is close to the product cost the overview uses', () => {
    for (const w of WOS.filter((x) => x.status === 'done')) {
      const line = DEMO_ORDERS.flatMap((o) => o.lines).find((l) => l.id === w.order_line_id)!;
      const c = costOf(w);
      expect(c.total).toBe(c.materials + c.labor + c.machine);
      expect(Math.abs(c.perUnit! / line.unit_cost_minor! - 1), w.number).toBeLessThan(0.15);
    }
  });

  it('open work orders have no unit cost until something is produced, and reserved stock is not cost', () => {
    const planned = WOS.find((w) => w.status === 'planned')!;
    expect(costOf(planned)).toMatchObject({ total: 0, perUnit: null });
    expect(costOf(planned).reservedValue).toBeGreaterThan(0);
  });

  it('flags only open work orders past their planned end as late', () => {
    expect(WOS.filter((w) => isLate(w, TODAY)).map((w) => w.status)).toEqual(['qc']);
    expect(delayDays(WOS.find((w) => w.status === 'qc')!, TODAY)).toBe(2);
  });

  it('spreads planned hours across weeks without losing any', () => {
    const w = WOS.find((x) => x.status === 'in_production')!;
    const weeks = weekStarts('2026-11-02', 20);
    for (const r of RESOURCES) {
      const planned = w.planned_hours.find((h) => h.resource === r.key)!.hours;
      expect(weeks.reduce((s, wk) => s + hoursInWeek(w, r.key, wk), 0)).toBeCloseTo(planned, 6);
    }
    expect(weeklyLoad(WOS, weekStarts(TODAY, 4))[1].cells[0].pct).toBeGreaterThan(1);
  });

  it('filters by status, product, late and text', () => {
    const f = { status: 'all', q: '', product: '', lateOnly: false } as const;
    expect(filterWorkOrders(WOS, f, TODAY)).toHaveLength(WOS.length);
    expect(filterWorkOrders(WOS, { ...f, status: 'done' }, TODAY).every((w) => w.status === 'done')).toBe(true);
    expect(filterWorkOrders(WOS, { ...f, lateOnly: true }, TODAY)).toHaveLength(1);
    expect(filterWorkOrders(WOS, { ...f, q: 'hotel' }, TODAY).every((w) => w.customer === 'Hotel Serra Azul')).toBe(true);
    expect(filterWorkOrders(WOS, { ...f, product: 'PL-DUN-60' }, TODAY).every((w) => w.product_code === 'PL-DUN-60')).toBe(true);
  });
});
