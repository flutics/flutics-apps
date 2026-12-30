// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const backend = vi.hoisted(() => ({ calls: [] as unknown[][] }));
const sdk = vi.hoisted(() => ({
  toast: vi.fn(),
  query: vi.fn(),
  useQuery: vi.fn(),
}));

vi.mock('../src/kit/backend', () => ({
  run: async (id: string, args: Record<string, unknown>) => {
    backend.calls.push([id, args]);
    return true;
  },
}));

vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR',
  toast: (...args: unknown[]) => sdk.toast(...args),
  query: (...args: unknown[]) => sdk.query(...args),
  useQuery: (id: string, args?: Record<string, unknown>) => sdk.useQuery(id, args),
}));

import { BomFormModal, BomMaterialsPanel, OrderFromBomModal } from '../src/Boms';

afterEach(() => {
  cleanup();
  backend.calls.length = 0;
  sdk.toast.mockReset();
  sdk.query.mockReset();
  sdk.useQuery.mockReset();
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
  it('shows shortage on BomMaterialsPanel', () => {
    sdk.useQuery.mockReturnValue({ rows: [{ sku: 'PAR-1', available: 0, std_cost_minor: 100 }], loading: false, error: null, refetch: () => {} });
    render(
      <BomMaterialsPanel
        workOrderId="wo-1"
        orderQty={10}
        snapshot={{ product: 'P', output_qty: 1, components: [{ name: 'Parafuso', qty: 4, sku: 'PAR-1' }] }}
      />,
    );
    expect(document.querySelector('.ant-tag-error')).toBeTruthy();
  });

  it('blocks save when SKU is not in inventory', async () => {
    sdk.useQuery.mockReturnValue({ rows: [], loading: false, error: null, refetch: () => {} });
    sdk.query.mockResolvedValue({ rows: [] });
    render(
      <BomFormModal
        open
        initial={{ id: 'b-ghost', product: 'Mesa', sku: 'GHOST-OUT', output_qty: 1, components: [{ name: 'Madeira', qty: 1, sku: 'GHOST-SKU' }] }}
        onClose={() => {}}
        onSaved={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(sdk.toast).toHaveBeenCalled());
    expect(backend.calls).toHaveLength(0);
  });

  it('save_bom receives trimmed product and components', async () => {
    sdk.useQuery.mockReturnValue({ rows: [{ sku: 'X', name: 'X', uom: 'un' }], loading: false, error: null, refetch: () => {} });
    sdk.query.mockImplementation(async (_id, args?: { q?: string }) => ({ rows: args?.q ? [{ sku: args.q, name: 'X', uom: 'un' }] : [] }));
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
    sdk.useQuery.mockReturnValue({ rows: [], loading: false, error: null, refetch: () => {} });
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