import { vi } from 'vitest';

const table = { columns: [], rows: [], row_count: 0, ms: 0 };

export class FluticsError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}
export const connectMeta = vi.fn(async () => ({ url: 'https://broker.example/connect/abc' }));
export const listMetaConnections = vi.fn(async () => ({ connections: [] as { account_id: string; name: string }[] }));
export const disconnectMeta = vi.fn(async (_accountId?: string) => ({ ok: true }));
export const action = vi.fn(async (_id?: string, _args?: Record<string, unknown>) => table);
export const sendMetaMessage = vi.fn(async (_accountId?: string | number, _recipientId?: string | number, _text?: string) => ({ message_id: 'mock-meta-message' }));
