import { vi } from 'vitest';

const table = { columns: [], rows: [], row_count: 0, ms: 0 };

export const action = vi.fn(async (_id?: string, _args?: Record<string, unknown>) => table);
export const sendMetaMessage = vi.fn(async (_accountId?: string | number, _recipientId?: string | number, _text?: string) => ({ message_id: 'mock-meta-message' }));
