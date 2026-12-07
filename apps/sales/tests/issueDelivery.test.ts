import { beforeEach, describe, expect, it, vi } from 'vitest';

const sdk = vi.hoisted(() => ({ action: vi.fn(), query: vi.fn() }));
vi.mock('@flutics/sdk', () => sdk);

import { issueDelivery } from '../src/domain/reservation';

const rows = (r: object[]) => Promise.resolve({ rows: r });
const wire = (queries: Record<string, object[]>) => sdk.query.mockImplementation((id: string) => rows(queries[id] ?? []));

describe('issueDelivery', () => {
  beforeEach(() => { sdk.action.mockReset(); sdk.query.mockReset(); });

  it('issues the finished good of a make line, not the materials it needs', async () => {
    wire({
      line_finished_item: [{ order_line_id: 'L1', item_id: 'FINISHED' }],
      order_availability: [{ order_line_id: 'L1', item_id: 'MATERIAL', qty_required: 10, short_qty: 0 }],
    });
    await issueDelivery('O1', 'L1', 4, 'ref');
    expect(sdk.action).toHaveBeenCalledWith('inventory.issue_for_delivery_v1', expect.objectContaining({
      payload: [{ sales_order_line_id: 'L1', item_id: 'FINISHED', qty: 4 }],
    }));
  });

  it('issues nothing for a make line with no finished item on record', async () => {
    wire({
      line_finished_item: [{ order_line_id: 'L1', item_id: null }],
      order_availability: [{ order_line_id: 'L1', item_id: 'MATERIAL', qty_required: 10, short_qty: 0 }],
    });
    await issueDelivery('O1', 'L1', 4, 'ref');
    expect(sdk.action).not.toHaveBeenCalled();
  });

  it('keeps issuing the stock item of a line that is not made to order', async () => {
    wire({ order_availability: [{ order_line_id: 'L2', item_id: 'RESALE', qty_required: 3, short_qty: 0 }] });
    await issueDelivery('O1', 'L2', 3, 'ref');
    expect(sdk.action).toHaveBeenCalledWith('inventory.issue_for_delivery_v1', expect.objectContaining({
      payload: [{ sales_order_line_id: 'L2', item_id: 'RESALE', qty: 3 }],
    }));
  });
});
