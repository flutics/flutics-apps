// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const backend = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('../src/kit/backend', () => ({
  run: async (id: string, args: Record<string, unknown>) => {
    backend.calls.push([id, args]);
    return true;
  },
}));

import { BomFormModal, OrderFromBomModal } from '../src/Boms';

afterEach(() => {
  cleanup();
  backend.calls.length = 0;
});
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;

const boms = [{
  id: 'b1',
  product: 'Produto Teste',
  sku: 'SKU-1',
  output_qty: 2,
  components: [{ name: 'Parafuso', qty: 4, uom: 'un' }],
}];

describe('BOM UI actions', { timeout: 15_000 }, () => {
  it('save_bom receives trimmed product and components', async () => {
    render(<BomFormModal open initial={null} onClose={() => {}} onSaved={() => {}} />);
    fireEvent.change(screen.getByLabelText('Produto'), { target: { value: '  Mesa  ' } });
    fireEvent.change(screen.getByLabelText('Nome do material 1'), { target: { value: 'Madeira' } });
    fireEvent.change(screen.getByLabelText('Quantidade 1'), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
    await waitFor(() => expect(backend.calls.length).toBe(1));
    const [, args] = backend.calls[0] as [string, Record<string, unknown>];
    expect(args).toMatchObject({
      product: 'Mesa',
      output_qty: 1,
      components: [{ name: 'Madeira', qty: 3 }],
    });
    expect(typeof args.id).toBe('string');
  });

  it('create_work_order from BOM modal passes bom_id and qty', async () => {
    render(<OrderFromBomModal open boms={boms} firstStage="planejada" onClose={() => {}} onCreated={() => {}} />);
    fireEvent.change(screen.getByLabelText('Título da ordem'), { target: { value: 'OP teste' } });
    fireEvent.click(screen.getByRole('button', { name: 'Criar ordem' }));
    await waitFor(() => expect(backend.calls.length).toBe(1));
    expect(backend.calls[0]).toEqual([
      'create_work_order',
      expect.objectContaining({
        title: 'OP teste',
        qty: 1,
        stage: 'planejada',
        bom_id: 'b1',
        client_ref: expect.any(String),
      }),
    ]);
  });
});