// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const sdk = vi.hoisted(() => ({ calls: [] as unknown[][] }));
vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR',
  toast: () => {},
  action: async (...args: unknown[]) => {
    sdk.calls.push(args);
    return {};
  },
  useQuery: () => ({ rows: [{ id: 'i1', sku: 'SKU-1', name: 'Frasco' }, { id: 'i2', sku: 'SKU-2', name: 'Tampa' }], loading: false, refetch: async () => {} }),
}));

import { SupplierItemModal } from '../src/components/SupplierItemModal';

afterEach(cleanup);
window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never;

// First test opens an antd Select portal in jsdom; under CPU contention it can exceed vitest's 5s default.
describe('SupplierItemModal: linking a new item to a supplier', { timeout: 20_000 }, () => {
  it('offers only unlinked items and creates the mapping with the price in minor units', async () => {
    const onClose = vi.fn();
    render(<SupplierItemModal open onClose={onClose} supplierId="s1" currency="BRL" linked={['i2']} refetch={[]} />);
    fireEvent.mouseDown(screen.getByRole('combobox'));
    const option = await screen.findByText('SKU-1 · Frasco');
    expect(screen.queryByText('SKU-2 · Tampa')).toBeNull();
    fireEvent.click(option);
    fireEvent.change(screen.getByLabelText(/Preço/), { target: { value: '12.34' } });
    fireEvent.click(screen.getByRole('button', { name: /Vincular$/ }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(sdk.calls).toEqual([['save_supplier_item', { supplier_id: 's1', item_id: 'i1', supplier_sku: undefined, price_minor: 1234, moq: undefined, lead_time_days: undefined }]]);
  });

  it('refuses to submit without an item', async () => {
    sdk.calls.length = 0;
    render(<SupplierItemModal open onClose={() => {}} supplierId="s1" currency="BRL" linked={[]} refetch={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /Vincular$/ }));
    await screen.findByText('Escolha o item');
    expect(sdk.calls).toEqual([]);
  });
});
