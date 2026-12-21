import { describe, expect, it } from 'vitest';
import { formatQty, requiredMaterials, type BomSnapshot } from './bom';

const bom: BomSnapshot = {
  product: 'Luminária',
  output_qty: 10,
  components: [
    { name: 'Cabo', qty: 2, sku: 'CB-1', uom: 'm' },
    { name: 'Soquete', qty: '1.5' },
  ],
};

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