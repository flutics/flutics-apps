import type { CSSProperties, MouseEvent, ReactNode } from 'react';

type Result<T> = { columns: { name: string; type: string }[]; rows: T[]; row_count: number; ms: number };
const table = <T,>(rows: T[]): Result<T> => ({ columns: [], rows, row_count: rows.length, ms: 1 });

const STATE = new URLSearchParams(window.location.search).get('state');
const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });

const HISTORY_ROW = {
  id: 'run-1',
  source: 'dolibarr',
  status: 'completed',
  summary_json: { created: 8, updated: 2, failed: 0, skipped: 1 },
  errors_json: [],
  created_at: '2026-11-20T10:30:00.000Z',
};

function failIfError() {
  if (STATE === 'error') throw MOCK_ERROR;
}

export function useQuery<T = unknown>(id: string, _args?: Record<string, unknown>) {
  if (STATE === 'loading') return { data: null, rows: [] as T[], loading: true, error: null, refetch: async () => null };
  if (STATE === 'error') return { data: null, rows: [] as T[], loading: false, error: MOCK_ERROR, refetch: async () => null };
  if (id === 'import_runs_recent') {
    const rows = (STATE === 'empty' ? [] : [HISTORY_ROW]) as T[];
    return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
  }
  return { data: table([]), rows: [] as T[], loading: false, error: null, refetch: async () => table([]) };
}

export async function query(id: string, _args?: Record<string, unknown>) {
  failIfError();
  if (
    id === 'sales_refs_page' ||
    id === 'sales_document_refs_page' ||
    id === 'stock_balance_refs_page' ||
    id === 'location_refs_page' ||
    id === 'billing_refs_page' ||
    id === 'supplier_refs_page' ||
    id === 'bill_refs_page'
  ) {
    return table([]);
  }
  if (id === 'sales_ref_lookup') return table([{ kind: 'account', id: 'acc-harness-1' }]);
  if (id === 'billing_ref_lookup') return table([]);
  return table([]);
}

export async function action(id: string) {
  failIfError();
  if (id === 'record_import_run') return table([]);
  return table([{ ok: true }]);
}

export async function saveFile(
  data: Uint8Array | ArrayBuffer | Blob | string,
  options: { filename: string; contentType?: string },
) {
  const blob =
    data instanceof Blob
      ? data
      : new Blob([typeof data === 'string' ? data : data instanceof Uint8Array ? data : new Uint8Array(data)], {
          type: options.contentType ?? 'application/octet-stream',
        });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = options.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function toast() {}

export const config = { app: 'import', app_id: 'import', name: 'Importação', version: '0.1.2', toolchain: '2026.10' };

export function Link({ to = '/', children, style, className, onClick }: { to?: string; children: ReactNode; style?: CSSProperties; className?: string; onClick?: (e: MouseEvent) => void }) {
  return (
    <a href={`#${to}`} style={style} className={className} onClick={onClick}>
      {children}
    </a>
  );
}

export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;
export async function recordHref(_app: string, _type: string, id: string | number) {
  return `#/${id}`;
}

// Test/harness locale helpers: keep existing Portuguese assertions under the new i18n layer.
export type Locale = 'en' | 'pt-BR';
export const getLocale = (): Locale => 'pt-BR';
export const useLocale = (): Locale => 'pt-BR';
export const formatDate = (value: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  value == null || value === '' ? '—' : new Date(value).toLocaleDateString('pt-BR', typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { ...opts, timeZone: 'UTC' } : opts);
export const formatNumber = (value: number, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', opts).format(value);
export const formatCurrency = (value: number, currency: string, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, ...(opts || {}) }).format(value);
