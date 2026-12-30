// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const sdk = vi.hoisted(() => ({
  runs: [] as unknown[][],
  drafts: {
    detail: [{ id: 'd1', number: 'MC-01', status: 'sent', currency: 'BRL', supplier_id: 's1', supplier: 'Fornecedor' }],
    lines: [
      { id: 'ln1', item_id: 'i1', sku: 'DV-LIS', item_name: 'Difusor', qty: 10, received_qty: 3, uom: 'un', unit_price_minor: 1000, line_total_minor: 10000 },
    ],
    receipts: [] as Record<string, unknown>[],
    locations: [{ id: 'loc1', name: 'Depósito' }],
    settings: [{ default_location_id: 'loc1' }],
  },
}));

vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR',
  toast: () => {},
  Link: ({ children }: { children: unknown }) => <span>{children}</span>,
  navigateApp: vi.fn(),
  useAppRoute: () => ({ path: '/minutas/d1' }),
  useQuery: (id: string) => {
    const refetch = async () => {};
    if (id === 'draft_detail') return { rows: sdk.drafts.detail, loading: false, refetch };
    if (id === 'draft_lines') return { rows: sdk.drafts.lines, loading: false, refetch };
    if (id === 'draft_receipts') return { rows: sdk.drafts.receipts, loading: false, refetch };
    if (id === 'locations_list') return { rows: sdk.drafts.locations, loading: false, refetch };
    if (id === 'get_settings') return { rows: sdk.drafts.settings, loading: false, refetch };
    return { rows: [], loading: false, refetch };
  },
}));

vi.mock('../src/hooks/useRun', () => ({
  useRun: () => ({
    run: async (...args: unknown[]) => {
      sdk.runs.push(args);
      return true;
    },
    busy: null,
  }),
  CHANGED_EVENT: 'inventory:changed',
  useRefetchOnChange: () => {},
}));

import { buildReceiveReason, DraftDetail } from '../src/pages/DraftsPage';

afterEach(() => {
  cleanup();
  sdk.runs.length = 0;
});
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;

describe('draft receive', () => {
  it('builds movement reason with optional NF note', () => {
    expect(buildReceiveReason()).toBe('Recebimento de minuta');
    expect(buildReceiveReason('  ')).toBe('Recebimento de minuta');
    expect(buildReceiveReason('NF 12345')).toBe('Recebimento de minuta · NF 12345');
  });

  it('prefills remaining qty and sends reason on submit', async () => {
    render(<DraftDetail id="d1" onChanged={{ refetch: async () => {} }} mobile={false} />);
    fireEvent.click(screen.getByRole('button', { name: /Receber/ }));
    await screen.findByLabelText(/Quantidade recebida/);
    expect(screen.getByText(/Restante:/).textContent).toContain('7');
    fireEvent.change(screen.getByLabelText(/Observação \/ NF/), { target: { value: 'NF 99' } });
    fireEvent.click(screen.getByRole('button', { name: /Registrar recebimento/ }));
    await waitFor(() => expect(sdk.runs).toHaveLength(1));
    const [action, args] = sdk.runs[0] as [string, Record<string, unknown>];
    expect(action).toBe('receive_draft_line');
    expect(args.qty).toBe(7);
    expect(args.reason).toBe('Recebimento de minuta · NF 99');
    expect(args.location_id).toBe('loc1');
  });
});