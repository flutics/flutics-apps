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

export function useQuery<T = unknown>(id: string, args?: Record<string, unknown>) {
  if (STATE === 'error') return { data: null, rows: [] as T[], loading: false, error: MOCK_ERROR, refetch: async () => null };
  let rows = (STATE === 'empty' ? [] : (QUERY_MAP[id] as T[]) ?? []) as T[];
  if (id === 'item_detail' && args?.item_id) {
    rows = rows.filter((r) => (r as { id: string }).id === args.item_id);
  }
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export async function action() {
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
