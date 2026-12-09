import { describe, expect, it } from 'vitest';
import { stageOf, toOrder, type PipelineRow } from '../src/pipeline';

const row = (o: Partial<PipelineRow>): PipelineRow => ({
  id: 'a', number: 'PV-1', customer: 'Acme', status: 'confirmed', total_minor: '1000', currency: 'BRL', promised_date: null,
  confirmed_at: '2026-12-01T00:00:00Z', updated_at: '2026-12-03T12:00:00Z', production_visible: true, work_orders: 0, work_orders_done: 0,
  shipping_visible: true, shipments: 0, shipments_delivered: 0, shipment_stage: null, shipment_issue: null, payment_hold: false, ...o,
});

describe('order pipeline', () => {
  it('maps status and shipment progress to funnel stages', () => {
    expect(stageOf(row({}))).toBe('confirmed');
    expect(stageOf(row({ status: 'in_fulfillment', work_orders: 2 }))).toBe('production');
    expect(stageOf(row({ status: 'in_fulfillment', shipments: 1, shipments_delivered: 0 }))).toBe('shipping');
    expect(stageOf(row({ status: 'in_fulfillment', shipments: 1, shipments_delivered: 1 }))).toBe('production');
    expect(stageOf(row({ status: 'shipped' }))).toBe('shipping');
    expect(stageOf(row({ status: 'delivered' }))).toBe('billing');
    expect(stageOf(row({ status: 'closed' }))).toBe('closed');
  });
  it('coerces bigint strings, counts idle days and carries shipment issues', () => {
    const o = toOrder(row({ shipment_issue: 'Avaria' }), Date.parse('2026-12-05T13:00:00Z'));
    expect(o).toMatchObject({ value: 1000, days: 2, stuck: 'Avaria' });
    expect(toOrder(row({ updated_at: null, confirmed_at: null })).days).toBe(0);
  });
  it('flags an order that waits on payment, ahead of a shipment issue', () => {
    expect(toOrder(row({ payment_hold: true })).stuck).toBe('Aguardando pagamento');
    expect(toOrder(row({ payment_hold: true, shipment_issue: 'Avaria' })).stuck).toBe('Aguardando pagamento');
  });
});
