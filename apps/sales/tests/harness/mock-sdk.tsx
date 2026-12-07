import { OVERVIEW_ROWS } from '../fixtures/overviewRows';
import { useEffect, useState, type ReactNode, type CSSProperties, type MouseEvent } from 'react';
import { ORDER_ID, SAMPLE } from '../fixtures/sampleData';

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
  order_overview: OVERVIEW_ROWS,
  orders_list: SAMPLE.orders_list,
  orders_without_reservation: SAMPLE.orders_without_reservation,
  order_detail: SAMPLE.order_detail,
  order_lines: SAMPLE.order_lines,
  order_events_list: SAMPLE.order_events_list,
  order_availability: SAMPLE.order_availability,
  line_status: SAMPLE.line_status,
  line_availability: SAMPLE.line_availability,
  line_movements: SAMPLE.line_movements,
  pipeline: SAMPLE.pipeline,
  products_list: SAMPLE.products_list,
  product_detail: SAMPLE.product_detail,
  product_bom_list: SAMPLE.product_bom_list,
  accounts_list: SAMPLE.accounts_list,
  account_detail: SAMPLE.account_detail,
  contacts_list: SAMPLE.contacts_list,
  contact_detail: SAMPLE.contact_detail,
  quotes_list: SAMPLE.quotes_list,
  quote_detail: SAMPLE.quote_detail,
  quote_lines_list: SAMPLE.quote_lines_list,
  get_settings: SAMPLE.get_settings,
  search: SAMPLE.search,
  account_contacts: SAMPLE.account_contacts,
  addresses_list: SAMPLE.addresses_list,
  activities_list: SAMPLE.activities_list,
  inbox_conversations: SAMPLE.inbox_conversations,
};

// Screenshot states: ?state=empty|loading|error. Empty keeps the record itself so detail pages show empty related lists.
const STATE = new URLSearchParams(window.location.search).get('state');
const KEEP_WHEN_EMPTY = new Set(['order_detail', 'account_detail', 'contact_detail', 'quote_detail', 'product_detail', 'get_settings']);
const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });

// account_id / contact_id args filter rows that carry that column (or its sales_* cross-app twin).
function byRelation(rows: unknown[], args?: Record<string, unknown>): unknown[] {
  const keys = (['account_id', 'contact_id'] as const).filter((k) => args?.[k]);
  if (!keys.length) return rows;
  return rows.filter((r) => {
    const row = r as Record<string, unknown>;
    return keys.every((k) => {
      const v = k in row ? row[k] : row[`sales_${k}`];
      return v === undefined || v === args![k];
    });
  });
}

function queryRows(id: string, args?: Record<string, unknown>): unknown[] {
  const all = (QUERY_MAP[id] as unknown[]) ?? [];
  if (id === 'order_detail' && args?.order_id) return all.filter((r) => (r as { id: string }).id === args.order_id);
  if (id === 'order_overview' && args?.order_id) return all.filter((r) => (r as { order_id: string }).order_id === args.order_id);
  if (id === 'order_lines' && args?.order_id) return all;
  if (id === 'line_status') {
    return all.filter((r) => {
      const row = r as { order_id?: string; line_id?: string };
      if (args?.order_id && row.order_id !== args.order_id) return false;
      if (args?.line_id && row.line_id !== args.line_id) return false;
      return true;
    });
  }
  if (id === 'line_availability' && args?.line_id) {
    return (SAMPLE.line_availability as { order_line_id: string }[]).filter((r) => r.order_line_id === args.line_id);
  }
  if (id === 'line_movements' && args?.line_id) {
    return (SAMPLE.line_movements as unknown[]) ?? [];
  }
  if (id === 'quote_detail' && args?.quote_id) return all.filter((r) => (r as { id: string }).id === args.quote_id);
  if (id === 'account_detail' && args?.account_id) return all;
  if (id === 'contact_detail' && args?.contact_id) return all.filter((r) => (r as { id: string }).id === args.contact_id);
  if (id === 'product_detail' && args?.product_id) return all;
  if (id === 'search' && args?.q) {
    const q = String(args.q).toLowerCase();
    return (SAMPLE.search as { label: string; sublabel: string }[]).filter(
      (x) => x.label.toLowerCase().includes(q) || x.sublabel.toLowerCase().includes(q),
    );
  }
  return byRelation(all, args);
}

export async function query<T = unknown>(id: string, args?: Record<string, unknown>) {
  return table(queryRows(id, args) as T[]);
}

export async function action() {
  return table([]);
}

export function useQuery<T = unknown>(
  id: string,
  args?: Record<string, unknown>,
  opts?: { enabled?: boolean },
) {
  const enabled = opts?.enabled !== false;
  if (enabled && STATE === 'loading') return { data: null, rows: [] as T[], loading: true, error: null, refetch: async () => null };
  if (enabled && STATE === 'error') return { data: null, rows: [] as T[], loading: false, error: MOCK_ERROR, refetch: async () => null };
  const empty = STATE === 'empty' && !KEEP_WHEN_EMPTY.has(id);
  const rows = (enabled && !empty ? queryRows(id, args) : []) as T[];
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export function Metric({ label, metric }: { label?: string; metric: string }) {
  return <div>{label ?? metric}</div>;
}
export function toast() {}
export function getUser() {
  return { id: 'u1', name: 'Marina Tavares', email: 'marina@lumina-bronze.example.com' };
}
export function useUser() {
  return getUser();
}
export function useTheme(): 'light' | 'dark' {
  return (document.documentElement.getAttribute('data-theme') as 'light' | 'dark') ?? 'light';
}
export const config = { app: 'sales', app_id: '1', name: 'Vendas', version: '0.1.0', toolchain: '2026.10' };

export function Link({
  to,
  children,
  style,
  onClick,
  className,
}: {
  to?: string;
  children: ReactNode;
  style?: CSSProperties;
  onClick?: (e: MouseEvent) => void;
  className?: string;
}) {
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

export const files = { save: async () => {}, open: async () => {} };
export const saveFile = files.save;
export const openFile = files.open;
export function ready() {
  return Promise.resolve();
}
export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;
