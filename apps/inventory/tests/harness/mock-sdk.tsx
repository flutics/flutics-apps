import { useEffect, useState, type ReactNode, type CSSProperties, type MouseEvent } from 'react';
import { SAMPLE } from '../fixtures/sampleData';

type Result<T> = { columns: { name: string; type: string }[]; rows: T[]; row_count: number; ms: number };

const listeners = new Set<() => void>();
function initialRoute() {
  const hash = window.location.hash.replace(/^#/, '');
  const q = new URLSearchParams(window.location.search).get('route');
  const p = hash || q || '/';
  return { path: p.startsWith('/') ? p : `/${p}`, search: '' };
}

let route = initialRoute();

export function navigateApp(appPath = '/', search = '', replace = false) {
  route = { path: appPath, search };
  (window as unknown as { __route?: typeof route }).__route = route;
  if (!replace) window.history.pushState({}, '', `#${appPath}`);
  listeners.forEach((l) => l());
}

export function useAppRoute() {
  const [, bump] = useState(0);
  useEffect(() => {
    const l = () => bump((x) => x + 1);
    listeners.add(l);
    return () => listeners.delete(l);
  }, []);
  return route;
}

function table<T>(rows: T[]): Result<T> {
  return { columns: [], rows, row_count: rows.length, ms: 1 };
}

const QUERY_MAP: Record<string, unknown> = { ...SAMPLE, stock_kpis: [SAMPLE.stock_kpis] };

const STATE = new URLSearchParams(window.location.search).get('state');
const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });

// Actions mutate in-memory drafts so flows that create a draft can be followed to its detail page.
const dyn = { drafts: [] as Record<string, unknown>[], lines: [] as Record<string, unknown>[], countSessions: [] as Record<string, unknown>[] };
(window as unknown as { __actions: unknown[] }).__actions = [];

export function useQuery<T = unknown>(id: string, args?: Record<string, unknown>) {
  if (STATE === 'error') return { data: null, rows: [] as T[], loading: false, error: MOCK_ERROR, refetch: async () => null };
  let rows = (STATE === 'empty' ? [] : (QUERY_MAP[id] as T[]) ?? []) as T[];
  if (id === 'stock_list' && args?.filter === 'low_stock') {
    rows = rows.filter((r) => {
      const x = r as { min_qty: number; available: number; incoming_qty: number };
      return x.min_qty > 0 && x.available + x.incoming_qty <= x.min_qty;
    });
  }
  if (id === 'drafts_list') rows = [...rows, ...(dyn.drafts as T[])];
  if (id === 'draft_detail' && args?.draft_id) {
    const d = dyn.drafts.find((x) => x.id === args.draft_id);
    if (d) rows = [d as T];
    else if (args.draft_id === 'd2') rows = SAMPLE.draft_sent_detail as T[];
  }
  if (id === 'draft_lines' && args?.draft_id) {
    const l = dyn.lines.filter((x) => x.draft_id === args.draft_id);
    if (l.length) rows = l as T[];
    else if (args.draft_id === 'd2') rows = SAMPLE.draft_sent_lines as T[];
  }
  if (id === 'draft_receipts' && args?.draft_id === 'd2') {
    rows = SAMPLE.draft_sent_receipts as T[];
  }
  if (id === 'count_sessions_list') rows = [...rows, ...(dyn.countSessions as T[])];
  if (id === 'count_session_lines_list' && args?.session_id) {
    const sid = String(args.session_id);
    if (sid !== 'cs1' && sid !== 'cs2') rows = [];
    else if (args.only_diff) rows = rows.filter((r) => { const x = r as { counted: number | null; expected: number }; return x.counted != null && x.counted !== x.expected; });
  }
  if (id === 'item_detail' && args?.item_id) {
    rows = rows.filter((r) => (r as { id: string }).id === args.item_id);
  }
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export async function action(id: string, args: Record<string, unknown> = {}) {
  (window as unknown as { __actions: unknown[] }).__actions.push({ id, args });
  if (id === 'create_purchase_draft') {
    const sup = (SAMPLE.suppliers_list as { id: string; name: string }[]).find((x) => x.id === args.supplier_id);
    dyn.drafts.push({ id: args.id, number: 'MC-26-0099', status: 'draft', origin: 'manual', currency: 'BRL', total_minor: 0, supplier_id: args.supplier_id, supplier: sup?.name, updated_at: new Date().toISOString(), created_at: new Date().toISOString() });
  }
  if (id === 'create_count_session') {
    const loc = (SAMPLE.locations_list as { id: string; name: string }[]).find((x) => x.id === args.location_id);
    const sid = `cs-dyn-${dyn.countSessions.length}`;
    dyn.countSessions.push({
      id: sid,
      reference: args.reference,
      status: 'draft',
      location: loc?.name ?? 'Todos os locais',
      category: args.category ?? null,
      created_at: new Date().toISOString(),
      finalized_at: null,
      lines_counted: 0,
      lines_total: 3,
      changed: null,
    });
    return { ...table([]), session_id: sid };
  }
  if (id === 'add_draft_line') {
    const it = (SAMPLE.stock_list as { id: string; sku: string; name: string; uom: string }[]).find((x) => x.id === args.item_id);
    dyn.lines.push({ id: `nl${dyn.lines.length}`, draft_id: args.draft_id, item_id: args.item_id, sku: it?.sku, item_name: it?.name, reason: 'manual', qty_suggested: args.qty, qty: args.qty, qty_locked: true, uom: it?.uom, unit_price_minor: 0, line_total_minor: 0, received_qty: 0 });
  }
  return table([]);
}

export async function query<T = unknown>(id: string) {
  if (id === 'item_import_result') return table([{ imported: 2, updated: 1, skipped: 1, errors: [{ row: 4, message: 'SKU obrigatório' }] }] as T[]);
  return table((QUERY_MAP[id] as T[]) ?? []);
}

export function toast() {}
export function getUser() {
  return { id: 'u1', name: 'Compras', email: 'compras@example.com' };
}
export function useUser() {
  return getUser();
}
export function useTheme(): 'light' | 'dark' {
  return (document.documentElement.getAttribute('data-theme') as 'light' | 'dark') ?? 'light';
}
export const config = { app: 'inventory', app_id: '1', name: 'Estoque', version: '0.1.0', toolchain: '2026.10' };

export function Link({ to, children, style, onClick, className }: { to?: string; children: ReactNode; style?: CSSProperties; onClick?: (e: MouseEvent) => void; className?: string }) {
  return (
    <a
      href={`#${to ?? '/'}`}
      className={className}
      style={style}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          e.preventDefault();
          navigateApp(to ?? '/');
        }
      }}
    >
      {children}
    </a>
  );
}

export const files = {
  save: async (d: unknown) => {
    (window as unknown as { __csv?: string }).__csv = typeof d === 'string' ? d : new TextDecoder().decode(d as Uint8Array);
  },
  open: async () => {},
};
export const saveFile = files.save;
export const openFile = files.open;

export function ready() {
  return Promise.resolve();
}
export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;

// Used by the shared @flutics/ui forms module; the harness never opens other apps.
export async function recordHref(_app: string, _type: string, id: string | number) {
  return `#/${id}`;
}
export function DownloadPdf({ children, ...rest }: { document: string; record?: string; children?: ReactNode }) {
  return (
    <button type="button" {...rest}>
      {children}
    </button>
  );
}

// Test/harness locale helpers: keep existing Portuguese assertions under the new i18n layer.
export type Locale = 'en' | 'pt-BR';
export const getLocale = (): Locale => 'pt-BR';
export const useLocale = (): Locale => 'pt-BR';
export const formatDate = (value: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  value == null || value === '' ? '—' : new Date(value).toLocaleDateString('pt-BR', typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { ...opts, timeZone: 'UTC' } : opts);
export const formatNumber = (value: number, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', opts).format(value);
export const formatCurrency = (value: number, currency: string, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, ...(opts || {}) }).format(value);
