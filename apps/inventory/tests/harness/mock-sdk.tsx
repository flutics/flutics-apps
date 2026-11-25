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

const QUERY_MAP: Record<string, unknown> = {
  stock_kpis: [SAMPLE.stock_kpis],
  stock_list: SAMPLE.stock_list,
  locations_list: SAMPLE.locations_list,
  alerts_list: SAMPLE.alerts_list,
  alert_events_recent: [{ kind: 'escalated', sku: 'DV-LIS' }],
  get_settings: [{ singleton: 'main', auto_draft_on_alert: true, draft_approval_required: true }],
  drafts_list: SAMPLE.drafts_list,
  draft_detail: [{ id: 'd1', number: 'MC-26-0031', status: 'draft', supplier: 'Vidraria Horizonte', total_minor: 150000, currency: 'BRL' }],
  draft_lines: [{ id: 'l1', sku: 'DV-LIS', item_name: 'Difusor vidro opalino Lis', qty: 60, qty_locked: false, unit_price_minor: 2500, line_total_minor: 150000 }],
  suppliers_list: SAMPLE.suppliers_list,
  movements_recent: [],
  assembly_queue: [],
  search: [],
};

export function useQuery<T = unknown>(id: string) {
  const rows = (QUERY_MAP[id] as T[]) ?? [];
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export function toast() {}
export function getUser() {
  return { id: 'u1', name: 'Carla Nunes', email: 'carla@example.com' };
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
  save: async () => {},
  open: async () => {},
};
export const saveFile = files.save;
export const openFile = files.open;

export function ready() {
  return Promise.resolve();
}