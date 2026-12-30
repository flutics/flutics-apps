// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const sdk = vi.hoisted(() => ({
  calls: [] as unknown[][],
  navigate: vi.fn(),
  drafts: [] as { id: string; status: string; supplier_id?: string; currency?: string }[],
  suppliers: [
    { id: 's1', name: 'Vidraria Horizonte', status: 'active', currency: 'BRL' },
    { id: 's2', name: 'Fundição Vale do Bronze', status: 'active', currency: 'BRL' },
  ],
  stock: [{ id: 'i1', sku: 'DV-LIS', name: 'Difusor Lis' }, { id: 'i2', sku: 'DV-38', name: 'Difusor Ø38' }],
}));

vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR',
  toast: () => {},
  navigateApp: (...args: unknown[]) => sdk.navigate(...args),
  action: async (...args: unknown[]) => {
    sdk.calls.push(args);
    return {};
  },
  useQuery: (_id: string) => {
    if (_id === 'suppliers_list') return { rows: sdk.suppliers, loading: false, refetch: async () => {} };
    return { rows: sdk.stock, loading: false, refetch: async () => {} };
  },
}));

import { AddDraftLineModal, NewPurchaseDraftModal } from '../src/components/DraftPurchaseModals';

afterEach(() => {
  cleanup();
  sdk.calls.length = 0;
  sdk.navigate.mockClear();
});
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;

describe('Draft purchase modals', { timeout: 20_000 }, () => {
  it('opens an existing draft for the supplier instead of creating another', async () => {
    sdk.drafts = [{ id: 'd-open', status: 'draft', supplier_id: 's2', currency: 'BRL' }];
    const onClose = vi.fn();
    render(<NewPurchaseDraftModal open onClose={onClose} drafts={sdk.drafts} listRefetch={{ refetch: async () => {} }} />);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByText('Fundição Vale do Bronze'));
    fireEvent.click(screen.getByRole('button', { name: /Criar minuta$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.navigate).toHaveBeenCalledWith('/minutas/d-open');
    expect(sdk.calls).toEqual([]);
  });

  it('creates a manual draft when none is open for the supplier', async () => {
    sdk.drafts = [{ id: 'd1', status: 'draft', supplier_id: 's1', currency: 'BRL' }];
    const onClose = vi.fn();
    render(<NewPurchaseDraftModal open onClose={onClose} drafts={sdk.drafts} listRefetch={{ refetch: async () => {} }} />);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    fireEvent.click(await screen.findByText('Fundição Vale do Bronze'));
    fireEvent.click(screen.getByRole('button', { name: /Criar minuta$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.calls).toHaveLength(1);
    const [action, args] = sdk.calls[0] as [string, Record<string, unknown>];
    expect(action).toBe('create_purchase_draft');
    expect(args.supplier_id).toBe('s2');
    expect(args.currency).toBe('BRL');
    expect(typeof args.id).toBe('string');
    expect(sdk.navigate).toHaveBeenCalledWith(`/minutas/${args.id}`);
  });

  it('adds a line without unit price when left empty', async () => {
    const onClose = vi.fn();
    render(
      <AddDraftLineModal
        open
        onClose={onClose}
        draftId="d1"
        currency="BRL"
        linked={['i2']}
        refetch={[{ refetch: async () => {} }]}
      />,
    );
    fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
    fireEvent.click(await screen.findByText('DV-LIS · Difusor Lis'));
    fireEvent.change(screen.getByLabelText(/Quantidade/), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /^Adicionar$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.calls).toEqual([['add_draft_line', { draft_id: 'd1', item_id: 'i1', qty: 5 }]]);
  });

  it('converts unit price to minor units when provided', async () => {
    const onClose = vi.fn();
    render(
      <AddDraftLineModal open onClose={onClose} draftId="d1" currency="BRL" linked={[]} refetch={[{ refetch: async () => {} }]} />,
    );
    fireEvent.mouseDown(screen.getAllByRole('combobox')[0]);
    fireEvent.click(await screen.findByText('DV-LIS · Difusor Lis'));
    fireEvent.change(screen.getByLabelText(/Quantidade/), { target: { value: '2,5' } });
    fireEvent.change(screen.getByLabelText(/Preço unitário/), { target: { value: '10,50' } });
    fireEvent.click(screen.getByRole('button', { name: /^Adicionar$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.calls).toEqual([['add_draft_line', { draft_id: 'd1', item_id: 'i1', qty: 2.5, unit_price_minor: 1050 }]]);
  });
});