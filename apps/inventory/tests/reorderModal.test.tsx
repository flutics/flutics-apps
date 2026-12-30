// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const sdk = vi.hoisted(() => ({
  calls: [] as unknown[][],
  navigate: vi.fn(),
  lines: [] as { item_id: string }[],
  drafts: [] as { id: string; status: string; supplier_id?: string; currency?: string }[],
  suppliers: [
    { id: 's1', name: 'Vidraria Horizonte', status: 'active', currency: 'BRL' },
    { id: 's2', name: 'Fundição Vale do Bronze', status: 'active', currency: 'BRL' },
  ],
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
  query: async () => ({ rows: sdk.lines }),
  useQuery: (id: string) => {
    if (id === 'suppliers_list') return { rows: sdk.suppliers, loading: false, refetch: async () => {} };
    if (id === 'drafts_list') return { rows: sdk.drafts, loading: false, refetch: async () => {} };
    return { rows: [], loading: false, refetch: async () => {} };
  },
}));

import { ReorderModal, type ReorderStockRow } from '../src/components/ReorderModal';

const item = (over: Partial<ReorderStockRow> = {}): ReorderStockRow => ({
  id: 'i1',
  sku: 'DV-LIS',
  name: 'Difusor Lis',
  uom: 'un',
  on_hand: 2,
  incoming_qty: 0,
  available: 2,
  min_qty: 10,
  reorder_qty: 20,
  supplier_id: 's1',
  ...over,
});

afterEach(() => {
  cleanup();
  sdk.calls.length = 0;
  sdk.navigate.mockClear();
  sdk.drafts = [];
  sdk.lines = [];
});
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;

describe('ReorderModal', { timeout: 20_000 }, () => {
  it('creates draft and adds lines then navigates', async () => {
    const onClose = vi.fn();
    render(
      <ReorderModal
        open
        onClose={onClose}
        items={[item(), item({ id: 'i2', sku: 'DV-38', name: 'Difusor Ø38' })]}
        refetch={{ refetch: async () => {} }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Gerar minuta$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.calls[0]?.[0]).toBe('create_purchase_draft');
    const draftId = (sdk.calls[0]?.[1] as Record<string, unknown>).id;
    expect(sdk.calls.filter((c) => c[0] === 'add_draft_line')).toHaveLength(2);
    expect(sdk.navigate).toHaveBeenCalledWith(`/minutas/${draftId}`);
  });

  it('reuses an existing open draft for the supplier', async () => {
    sdk.drafts = [{ id: 'd-open', status: 'draft', supplier_id: 's1', currency: 'BRL' }];
    const onClose = vi.fn();
    render(<ReorderModal open onClose={onClose} items={[item()]} refetch={{ refetch: async () => {} }} />);
    fireEvent.click(screen.getByRole('button', { name: /Gerar minuta$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.calls.find((c) => c[0] === 'create_purchase_draft')).toBeUndefined();
    expect(sdk.calls).toEqual([['add_draft_line', { draft_id: 'd-open', item_id: 'i1', qty: 20 }]]);
    expect(sdk.navigate).toHaveBeenCalledWith('/minutas/d-open');
  });

  it('skips items already on the reused draft', async () => {
    sdk.drafts = [{ id: 'd-open', status: 'draft', supplier_id: 's1', currency: 'BRL' }];
    sdk.lines = [{ item_id: 'i1' }];
    const onClose = vi.fn();
    render(<ReorderModal open onClose={onClose} items={[item(), item({ id: 'i2', sku: 'DV-38', name: 'Difusor Ø38' })]} refetch={{ refetch: async () => {} }} />);
    fireEvent.click(screen.getByRole('button', { name: /Gerar minuta$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.calls).toEqual([['add_draft_line', { draft_id: 'd-open', item_id: 'i2', qty: 20 }]]);
  });

  it('does not call actions with empty item list', async () => {
    const onClose = vi.fn();
    render(<ReorderModal open onClose={onClose} items={[]} refetch={{ refetch: async () => {} }} />);
    const ok = screen.getByRole('button', { name: /Gerar minuta$/ }) as HTMLButtonElement;
    expect(ok.disabled).toBe(true);
    fireEvent.click(ok);
    expect(sdk.calls).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not submit when quantity is zero', async () => {
    const onClose = vi.fn();
    render(
      <ReorderModal
        open
        onClose={onClose}
        items={[item({ available: 50, incoming_qty: 0, min_qty: 10, reorder_qty: 0 })]}
        refetch={{ refetch: async () => {} }}
      />,
    );
    const ok = screen.getByRole('button', { name: /Gerar minuta$/ }) as HTMLButtonElement;
    expect(ok.disabled).toBe(true);
    fireEvent.click(ok);
    expect(sdk.calls).toEqual([]);
    expect(onClose).not.toHaveBeenCalled();
  });
});