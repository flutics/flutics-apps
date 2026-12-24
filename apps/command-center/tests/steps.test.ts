import { describe, expect, it } from 'vitest';
import { STEPS, doneKeys } from '../src/steps';
import type { StationRow } from '../src/station-data';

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

const pedido = STEPS[1]!.key;
const faturar = STEPS[3]!.key;
const base = STEPS[0]!.key;
const estoque = STEPS[2]!.key;
const apps = ['import', 'sales', 'inventory', 'billing'] as const;

describe('STEPS', () => {
  it('has four entries with valid links', () => {
    expect(STEPS).toHaveLength(4);
    for (const step of STEPS) {
      for (const link of step.links) {
        expect(apps).toContain(link.app);
        if (link.path != null) expect(link.path.startsWith('/')).toBe(true);
      }
    }
  });
});

describe('doneKeys', () => {
  it('marks nothing on empty rows', () => {
    expect(doneKeys([]).size).toBe(0);
  });

  it('marks nothing when stations are locked', () => {
    const rows = [
      row('sold', { visible: false, count: null }),
      row('billing', { visible: false, count: null }),
      row('delivered', { visible: false, count: null }),
    ];
    expect(doneKeys(rows).size).toBe(0);
  });

  it('marks pedido when sold has count > 0', () => {
    const done = doneKeys([row('sold', { count: 3 })]);
    expect(done.has(pedido)).toBe(true);
    expect(done.has(faturar)).toBe(false);
  });

  it('marks pedido when delivered has count > 0', () => {
    expect(doneKeys([row('delivered', { count: 1 })]).has(pedido)).toBe(true);
  });

  it('marks faturar when pedido is done and billing is visible at zero', () => {
    const done = doneKeys([
      row('sold', { count: 2 }),
      row('billing', { count: 0 }),
    ]);
    expect(done.has(pedido)).toBe(true);
    expect(done.has(faturar)).toBe(true);
  });

  it('does not mark faturar when billing is zero but no sold/delivered signal', () => {
    const done = doneKeys([row('billing', { count: 0 })]);
    expect(done.has(faturar)).toBe(false);
  });

  it('never auto-completes base or estoque', () => {
    const heavy = [
      row('sold', { count: 9 }),
      row('delivered', { count: 20 }),
      row('billing', { count: 0 }),
      row('leads', { count: 100 }),
    ];
    const done = doneKeys(heavy);
    expect(done.has(base)).toBe(false);
    expect(done.has(estoque)).toBe(false);
  });

  it('ignores invisible or null counts for completion', () => {
    expect(doneKeys([row('sold', { visible: false, count: 5 })]).has(pedido)).toBe(false);
    expect(doneKeys([row('sold', { count: null })]).has(pedido)).toBe(false);
    expect(
      doneKeys([row('sold', { count: 1 }), row('billing', { visible: false, count: 0 })]).has(faturar),
    ).toBe(false);
  });
});