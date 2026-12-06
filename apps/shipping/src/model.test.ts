import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';
import { costByCarrier, departureStatus, dispatchedToday, dockHeat, flow, freightPerKg, funnel, onTimePct, shipmentApi, workdays, type DepartureRow, type ShipmentRow } from './model';

const S = (p: Partial<ShipmentRow>): ShipmentRow => ({
  id: 'x', title: 'EX', subtitle: null, stage: 'separar', owner: null, owner_name: null, due_date: null, amount_minor: '0', progress: 0, flag: 'normal', tags: null, custom: null,
  sales_order_ref: null, customer: null, carrier_id: null, carrier_name: null, carrier_mode: null, tracking_code: null, dock: null, pickup_at: null, weight_g: 0, volumes: 1,
  freight_minor: 0, destination_city: null, destination_uf: null, shipped_at: null, delivered_at: null, issue: null, ...p,
});
const today = dayjs('2026-06-17T12:00:00'); // a Wednesday

describe('shipping model', () => {
  it('maps an own-fleet shipment with its destination and tags', () => {
    const i = shipmentApi.toItem(S({ carrier_mode: 'own_fleet', carrier_name: 'Frota própria', destination_city: 'Osasco', destination_uf: 'SP', volumes: 8, weight_g: '96000' }));
    expect(i.sub).toBe('Osasco, SP · Frota própria');
    expect(i.tags).toEqual(['Frota própria', '8 vol.']);
    expect(i.fields?.['Peso (kg)']).toBe(96);
  });

  it('derives departure status from stage and pickup time', () => {
    const d = (stage: string, at: string): DepartureRow => ({ id: 'd', title: 't', pickup_at: at, dock: null, volumes: 1, destination_city: null, destination_uf: null, stage, carrier: null });
    expect(departureStatus(d('coleta', '2026-06-17T09:00:00'), today)).toEqual({ status: 'ready' });
    expect(departureStatus(d('embalar', '2026-06-17T13:00:00'), today)).toEqual({ status: 'loading' });
    expect(departureStatus(d('separar', '2026-06-17T11:00:00'), today)).toEqual({ status: 'late', delay: 60 });
  });

  it('weights on-time share by deliveries, zero when none', () => {
    expect(onTimePct([{ name: 'a', delivered: 8, on_time_pct: 100, avg_days: 2 }, { name: 'b', delivered: '2', on_time_pct: 0, avg_days: null }])).toBe(80);
    expect(onTimePct([])).toBe(0);
  });

  it('computes freight per kg overall and per carrier, ignoring unweighed shipments', () => {
    const rows = [S({ carrier_name: 'A', weight_g: 10000, freight_minor: 5000 }), S({ carrier_name: 'B', weight_g: 10000, freight_minor: 7000 }), S({ carrier_name: 'B' })];
    expect(freightPerKg(rows)).toBe(600);
    expect(costByCarrier(rows)).toEqual([{ label: 'B', value: 700 }, { label: 'A', value: 500 }]);
  });

  it('counts dispatches and deliveries per working day', () => {
    const rows = [S({ shipped_at: today.toISOString() }), S({ shipped_at: today.toISOString(), delivered_at: today.add(-1, 'day').toISOString() })];
    expect(dispatchedToday(rows, today)).toBe(2);
    const f = flow(rows, workdays(today));
    expect(f.dispatched[9]).toBe(2);
    expect(f.delivered[8]).toBe(1);
    expect(f.labels).toHaveLength(10);
  });

  it('builds the dock heat and funnel from shipments', () => {
    const rows = [S({ dock: 'Doca 1', pickup_at: '2026-06-17T09:00:00', stage: 'coleta' }), S({ stage: 'entregue' })];
    expect(dockHeat(rows)).toEqual([{ label: 'Doca 1', cells: [0, 0, 1, 0, 0] }]);
    expect(funnel(rows).map((s) => s.value)).toEqual([2, 2, 1, 1]);
  });
});
