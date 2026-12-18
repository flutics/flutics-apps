import { describe, expect, it } from 'vitest';
import {
  bottleneckKey, contactDetail, groupMissingPieces, mapStations, STATION_ORDER, type StationRow,
} from '../src/station-data';

const row = (station: StationRow['station'], o: Partial<StationRow> = {}): StationRow => ({
  station,
  visible: true,
  count: 0,
  value_minor: 0,
  leads_count: null,
  threads_count: null,
  alerts_visible: false,
  ...o,
});

describe('stations funnel', () => {
  it('keeps eight stations in flow order', () => {
    const stations = mapStations(STATION_ORDER.map((s) => row(s, { count: 1 })));
    expect(stations.map((s) => s.key)).toEqual([...STATION_ORDER]);
  });

  it('marks the busiest pre-delivery station', () => {
    const stations = mapStations([
      row('leads', { count: 2 }),
      row('contact', { count: 5 }),
      row('negotiation', { count: 5 }),
      row('sold', { count: 1 }),
      row('billing', { count: 0, visible: false }),
      row('production', { count: 9 }),
      row('shipping', { count: 3 }),
      row('delivered', { count: 99 }),
    ]);
    expect(bottleneckKey(stations)).toBe('production');
  });

  it('formats contact breakdown and groups shortages by order', () => {
    const contact = mapStations([row('contact', { leads_count: 3, threads_count: 5, count: 8 })]).find((s) => s.key === 'contact')!;
    expect(contactDetail(contact)).toBe('8 pessoas · 3 leads · 5 conversas');
    expect(contactDetail({ ...contact, leadsCount: null })).toBe('8 pessoas · 5 conversas · parcial');
    const grouped = groupMissingPieces([
      { order_id: 'b', order_number: 'PV-2', customer: 'Beta', item_id: '1', sku: 'A-1', item_name: 'Parafuso', uom: 'un', short_qty: 2 },
      { order_id: 'a', order_number: 'PV-1', customer: 'Alfa', item_id: '2', sku: 'B-2', item_name: 'Porca', uom: 'un', short_qty: 1 },
    ]);
    expect(grouped.map((o) => o.orderNumber)).toEqual(['PV-1', 'PV-2']);
    expect(grouped[1]!.items[0]!.shortQty).toBe(2);
  });
});