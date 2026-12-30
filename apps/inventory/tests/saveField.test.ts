// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

// A plain function (not vi.fn) so a rejecting call is not tracked as an unhandled rejection.
const sdk = vi.hoisted(() => ({ calls: [] as unknown[][], fail: false }));
vi.mock('@flutics/sdk', () => ({
  getLocale: () => 'pt-BR',
  useLocale: () => 'pt-BR',
  toast: () => {},
  action: async (...args: unknown[]) => {
    sdk.calls.push(args);
    if (sdk.fail) throw new Error('forbidden');
  },
}));

import { saveField } from '../src/hooks/useRun';

describe('saveField (supplier item inline edits)', () => {
  it('sends only the edited field, reloads the queries, then announces the change', async () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    const changed = vi.fn();
    window.addEventListener('inventory:changed', changed);
    await saveField('save_supplier_item', { supplier_id: 's1', item_id: 'i1', price_minor: 1250 }, [{ refetch }]);
    expect(sdk.calls).toEqual([['save_supplier_item', { supplier_id: 's1', item_id: 'i1', price_minor: 1250 }]]);
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('rejects without reloading when the server refuses, so the field can roll back', async () => {
    sdk.fail = true;
    const refetch = vi.fn();
    await expect(saveField('save_supplier_item', { supplier_id: 's1', item_id: 'i1', price_minor: 1 }, [{ refetch }])).rejects.toThrow('forbidden');
    expect(refetch).not.toHaveBeenCalled();
  });
});
