// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  action: vi.fn(),
  toast: vi.fn(),
  run: vi.fn(),
}));

vi.mock('@flutics/sdk', () => ({
  action: (...args: unknown[]) => mocks.action(...args),
  toast: (...args: unknown[]) => mocks.toast(...args),
}));

vi.mock('../src/kit/backend', () => ({
  run: (...args: unknown[]) => mocks.run(...args),
}));

import { syncWorkOrderStock } from '../src/StockSync';
import type { OrderRow } from '../src/model';

const row = {
  id: '6d4f0000-0000-4000-8000-000000000099',
  produced_qty: 10,
  bom: { product: 'Produto', sku: 'OUT-1', output_qty: 1, components: [{ name: 'Parafuso', qty: 2, sku: 'PAR-1' }] },
} as OrderRow;

afterEach(() => {
  mocks.action.mockReset();
  mocks.toast.mockReset();
  mocks.run.mockReset();
});

describe('syncWorkOrderStock', () => {
  it('posts inventory movements then marks the order synced', async () => {
    mocks.action.mockResolvedValue({});
    mocks.run.mockResolvedValue(true);
    await syncWorkOrderStock(row);
    expect(mocks.action).toHaveBeenCalledWith('inventory.post_work_order_stock_v1', {
      ref: row.id,
      lines: [
        { sku: 'PAR-1', qty: 20, kind: 'consume' },
        { sku: 'OUT-1', qty: 10, kind: 'output' },
      ],
    });
    expect(mocks.run).toHaveBeenCalledWith('mark_stock_synced', { id: row.id });
    expect(mocks.toast).toHaveBeenCalledWith('Estoque atualizado.', 'success');
  });

  it('surfaces inventory failure without marking synced', async () => {
    mocks.action.mockRejectedValue(new Error('saldo insuficiente'));
    await expect(syncWorkOrderStock(row)).resolves.toBeUndefined();
    expect(mocks.run).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(
      'Ordem concluída. Estoque não atualizado: saldo insuficiente. Você pode tentar de novo na ordem.',
      'error',
    );
  });
});