import { describe, expect, it } from 'vitest';
import { downtimeRows, lateOrders, orderApi, scrapByOrder, scrapPct, toStation, type OrderRow } from './model';

const O = (p: Partial<OrderRow>): OrderRow => ({
  id: 'x', title: 'OP', subtitle: null, stage: 'producao', owner: null, owner_name: null, due_date: null, amount_minor: '0', progress: 0, flag: 'normal', tags: null, custom: null,
  product: null, station: null, qty: 0, produced_qty: 0, scrap_qty: 0, overdue: false,
  number: null, customer: null, planned_start: null, planned_end: null, actual_start: null, actual_end: null, bom_id: null, bom: null,
  sales_order_line_id: null, stock_synced_at: null, ...p,
});

describe('production model', () => {
  it('computes scrap as a share of the output, zero when nothing was made', () => {
    expect(scrapPct([O({ produced_qty: 90, scrap_qty: 10 }), O({ produced_qty: 10, scrap_qty: 0 })])).toBe(10);
    expect(scrapPct([O({})])).toBe(0);
  });

  it('ranks scrap per order and skips orders with no output', () => {
    const rows = [O({ title: 'A', produced_qty: 100, scrap_qty: 2 }), O({ title: 'B', produced_qty: 50, scrap_qty: 5 }), O({ title: 'C' })];
    expect(scrapByOrder(rows)).toEqual([{ label: 'B', value: 10 }, { label: 'A', value: 2 }]);
  });

  it('counts late orders only when the stage is still open', () => {
    const rows = [O({ overdue: true }), O({ overdue: true, stage: 'concluida' }), O({})];
    expect(lateOrders(rows, ['concluida', 'cancelada']).length).toBe(1);
  });

  it('labels downtime causes and coerces bigint strings', () => {
    expect(downtimeRows([{ cause: 'setup', minutes: '96' }, { cause: 'new_cause', minutes: 3 }])).toEqual([{ label: 'Setup', value: 96 }, { label: 'new_cause', value: 3 }]);
  });

  it('maps stations with and without a current order', () => {
    const s = toStation({ id: '1', name: 'Dobra', kind: null, status: 'running', capacity_per_hour: 60, status_note: null, position: '2' as unknown as number, order_title: 'OP-1', qty: '240' as unknown as number, produced_qty: 168 });
    expect(s).toMatchObject({ op: 'OP-1', position: 2, done: 168, plan: 240 });
    expect(toStation({ id: '2', name: 'Embalagem', kind: null, status: 'idle', capacity_per_hour: 0, status_note: 'x', position: 0, order_title: null, qty: null, produced_qty: null }).op).toBeUndefined();
  });

  it('sends the planned quantity when a board item is created', () => {
    expect(orderApi.createArgs({ id: 'n-1', title: 'OP', stage: 'planejada', qty: 12 }, undefined)).toMatchObject({ title: 'OP', qty: 12 });
  });

  it('maps an order to a board item', () => {
    const i = orderApi.toItem(O({ amount_minor: '1000', flag: 'high', owner_name: 'A', owner: 'u1' }));
    expect(i).toMatchObject({ amount: 1000, flag: 'high', owner: 'A', ownerId: 'u1' });
  });
});
