// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  action: vi.fn(),
  toast: vi.fn(),
  run: vi.fn(),
  query: vi.fn(),
}));

vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR',
  action: (...args: unknown[]) => mocks.action(...args),
  toast: (...args: unknown[]) => mocks.toast(...args),
  query: (...args: unknown[]) => mocks.query(...args),
}));

vi.mock('../src/kit/backend', () => ({
  run: (...args: unknown[]) => mocks.run(...args),
}));

import { render } from '@testing-library/react';
import { completeWorkOrderWithStock, syncWorkOrderStock, WorkOrderStockSync } from '../src/StockSync';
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
  mocks.query.mockReset();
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

const inspecaoRow = { ...row, stage: 'inspecao' } as OrderRow;

describe('completeWorkOrderWithStock', () => {
  it('posts stock, reads materials cost, completes and marks synced', async () => {
    mocks.action.mockImplementation(async (id: string) => {
      if (id === 'inventory.post_work_order_stock_v1') return {};
      if (id === 'complete_work_order') return {};
      if (id === 'mark_stock_synced') return {};
      throw new Error(id);
    });
    mocks.query.mockResolvedValue({ rows: [{ materials_minor: 1500 }] });
    await completeWorkOrderWithStock(inspecaoRow);
    expect(mocks.action.mock.calls.map((c) => c[0])).toEqual([
      'inventory.post_work_order_stock_v1',
      'complete_work_order',
      'mark_stock_synced',
    ]);
    expect(mocks.action).toHaveBeenCalledWith('complete_work_order', { id: row.id, materials_cost_minor: 1500 });
    expect(mocks.query).toHaveBeenCalledWith('work_order_cost', { work_order_id: row.id });
  });

  it('keeps the order in inspection and refreshes when the cost read fails after posting', async () => {
    mocks.action.mockResolvedValue({});
    mocks.query.mockRejectedValue(new Error('offline'));
    const onDone = vi.fn();
    await completeWorkOrderWithStock(inspecaoRow, onDone);
    expect(mocks.action.mock.calls.map((c) => c[0])).toEqual(['inventory.post_work_order_stock_v1']);
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining('Estoque registrado, ordem ainda em inspeção'), 'error');
  });

  it('refreshes when complete_work_order is rejected after posting', async () => {
    mocks.action.mockImplementation(async (id: string) => {
      if (id === 'complete_work_order') throw new Error('COST_CHANGED');
      return {};
    });
    mocks.query.mockResolvedValue({ rows: [{ materials_minor: 21 }] });
    const onDone = vi.fn();
    await completeWorkOrderWithStock(inspecaoRow, onDone);
    expect(mocks.action).toHaveBeenCalledWith('complete_work_order', { id: row.id, materials_cost_minor: 21 });
    expect(mocks.action).not.toHaveBeenCalledWith('mark_stock_synced', expect.anything());
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('rejects shortage without complete or mark', async () => {
    mocks.action.mockRejectedValue(new Error('saldo insuficiente'));
    await completeWorkOrderWithStock(inspecaoRow);
    expect(mocks.action).toHaveBeenCalledTimes(1);
    expect(mocks.query).not.toHaveBeenCalled();
  });

  it('runs post and complete only once when invoked twice in flight', async () => {
    let resolvePost: () => void = () => {};
  const postGate = new Promise<void>((r) => { resolvePost = r; });
    mocks.action.mockImplementation(async (id: string) => {
      if (id === 'inventory.post_work_order_stock_v1') {
        await postGate;
        return {};
      }
      if (id === 'complete_work_order') return {};
      if (id === 'mark_stock_synced') return {};
      throw new Error(id);
    });
    mocks.query.mockResolvedValue({ rows: [{ cost_minor: 100 }] });
    const p1 = completeWorkOrderWithStock(inspecaoRow);
    const p2 = completeWorkOrderWithStock(inspecaoRow);
    resolvePost();
    await Promise.all([p1, p2]);
    expect(mocks.action.mock.calls.filter((c) => c[0] === 'inventory.post_work_order_stock_v1')).toHaveLength(1);
    expect(mocks.action.mock.calls.filter((c) => c[0] === 'complete_work_order')).toHaveLength(1);
  });
});

describe('WorkOrderStockSync', () => {
  it('shows no pending state when the BOM has nothing to post', () => {
    const empty = { ...row, stage: 'concluida', sales_order_line_id: null, stock_synced_at: null, bom: { product: 'P', output_qty: 1, components: [{ name: 'Cola', qty: 1 }] } } as unknown as OrderRow;
    const { container } = render(<WorkOrderStockSync row={empty} onChanged={() => {}} />);
    expect(container.textContent).toBe('');
  });
});
