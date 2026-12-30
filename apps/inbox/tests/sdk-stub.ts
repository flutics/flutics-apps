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

// Test/harness locale helpers: keep existing Portuguese assertions under the new i18n layer.
export type Locale = 'en' | 'pt-BR';
export const getLocale = (): Locale => 'pt-BR';
export const useLocale = (): Locale => 'pt-BR';
export const formatDate = (value: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  value == null || value === '' ? '—' : new Date(value).toLocaleDateString('pt-BR', typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { ...opts, timeZone: 'UTC' } : opts);
export const formatNumber = (value: number, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', opts).format(value);
export const formatCurrency = (value: number, currency: string, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, ...(opts || {}) }).format(value);
