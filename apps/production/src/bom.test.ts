import { describe, expect, it } from 'vitest';
import { estimateMaterialCost, formatQty, materialAvailability, normSku, parseComponentQty, requiredMaterials, stockLines, type BomSnapshot } from './bom';

const bom: BomSnapshot = {
  product: 'Luminária',
  output_qty: 10,
  components: [
    { name: 'Cabo', qty: 2, sku: 'CB-1', uom: 'm' },
    { name: 'Soquete', qty: '1.5' },
  ],
};

describe('parseComponentQty', () => {
  it('parses pt-BR thousands with dot grouping', () => {
    expect(parseComponentQty('1.000')).toBe(1000);
    expect(parseComponentQty('1.000.000')).toBe(1000000);
  });

  it('keeps decimal dot forms that are not thousands grouping', () => {
    expect(parseComponentQty('0.125')).toBe(0.125);
    expect(parseComponentQty('1.5')).toBe(1.5);
  });

  it('parses comma decimals as before', () => {
    expect(parseComponentQty('1,5')).toBe(1.5);
    expect(parseComponentQty('1.000,5')).toBe(1000.5);
  });

  it('round-trips stored decimal qty through edit form strings', () => {
    const stored = 1.234;
    const draftQty = String(stored).replace('.', ',');
    expect(draftQty).toBe('1,234');
    expect(parseComponentQty(draftQty)).toBe(stored);
  });
});

describe('requiredMaterials', () => {
  it('scales component qty by order qty / output_qty', () => {
    const rows = requiredMaterials(bom, 20);
    expect(rows).toEqual([
      { sku: 'CB-1', name: 'Cabo', uom: 'm', qty: 4 },
      { sku: '—', name: 'Soquete', uom: '—', qty: 3 },
    ]);
  });

  it('rounds to three decimals', () => {
    const tricky: BomSnapshot = {
      product: 'X',
      output_qty: 3,
      components: [{ name: 'A', qty: 1 }],
    };
    expect(requiredMaterials(tricky, 1)[0].qty).toBe(0.333);
  });

  it('accepts string numeric fields', () => {
    const snap: BomSnapshot = { product: 'Y', output_qty: '4', components: [{ name: 'B', qty: '2' }] };
    expect(requiredMaterials(snap, 8)[0].qty).toBe(4);
  });

  it('formats quantities for pt-BR without trailing fractional zeros', () => {
    expect(formatQty(80)).toBe('80');
    expect(formatQty(7.5)).toBe('7,5');
    expect(formatQty(1234.5)).toBe('1.234,5');
  });
});

describe('stockLines', () => {
  it('builds consume and output lines from produced qty, skipping components without SKU', () => {
    const { lines, skipped } = stockLines({
      produced_qty: 20,
      bom: { product: 'Luminária', sku: 'LUM-1', output_qty: 10, components: bom.components },
    });
    expect(skipped).toBe(1);
    expect(lines).toEqual([
      { sku: 'CB-1', qty: 4, kind: 'consume' },
      { sku: 'LUM-1', qty: 20, kind: 'output' },
    ]);
  });

  it('merges components that repeat a SKU', () => {
    const { lines } = stockLines({
      produced_qty: 2,
      bom: { product: 'P', output_qty: 1, components: [{ name: 'A', sku: 'X-1', qty: 1 }, { name: 'B', sku: 'x-1', qty: 2 }] },
    });
    expect(lines).toEqual([{ sku: 'X-1', qty: 6, kind: 'consume' }]);
  });

  it('returns no lines when there is no production', () => {
    expect(stockLines({ produced_qty: 0, bom })).toEqual({ lines: [], skipped: 0 });
  });
});

describe('materialAvailability', () => {
  const req = requiredMaterials(bom, 10);

  it('marks ok, short, missing_sku and unknown_sku', () => {
    const rows = materialAvailability(req, [{ sku: 'CB-1', available: 100, std_cost_minor: 50 }]);
    expect(rows.find((r) => r.sku === 'CB-1')).toMatchObject({ status: 'ok', short: 0 });
    expect(rows.find((r) => r.name === 'Soquete')).toMatchObject({ status: 'missing_sku' });
    const unknown = materialAvailability([{ sku: 'X-9', name: 'X', uom: 'un', qty: 1 }], []);
    expect(unknown[0]).toMatchObject({ status: 'unknown_sku' });
    const short = materialAvailability([{ sku: 'CB-1', name: 'C', uom: 'm', qty: 5 }], [{ sku: 'cb-1 ', available: 2 }]);
    expect(short[0]).toMatchObject({ status: 'short', short: 3 });
  });

  it('matches SKU case and spaces like Inventory', () => {
    expect(normSku('  AbC ')).toBe('abc');
  });

  it('sums duplicate SKU rows in cost estimate', () => {
    const dup = [
      { sku: 'A', name: 'a', uom: 'un', qty: 2 },
      { sku: 'a', name: 'b', uom: 'un', qty: 3 },
    ];
    expect(estimateMaterialCost(dup, [{ sku: 'A', std_cost_minor: 100 }])).toBe(500);
  });
});