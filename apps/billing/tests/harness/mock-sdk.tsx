import { useEffect, useState, type ReactNode, type CSSProperties, type MouseEvent } from 'react';
import { SAMPLE, INVOICE_ID } from '../fixtures/sampleData';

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

const QUERY_MAP: Record<string, unknown> = { ...SAMPLE };
const STATE = new URLSearchParams(window.location.search).get('state');
const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });
// Settings-like reads keep data in the empty state so screens render their empty views, not a broken shell.
const KEEP_WHEN_EMPTY = new Set(['invoice_detail', 'client_detail', 'get_settings']);

function queryRows(id: string, args?: Record<string, unknown>): unknown[] {
  const all = (QUERY_MAP[id] as unknown[]) ?? [];
  if (id === 'invoice_detail' && args?.invoice_id) {
    return all.filter((r) => (r as { id: string }).id === args.invoice_id);
  }
  if (id === 'installments_list' && args?.invoice_id) {
    return all.filter((r) => (r as { invoice_id?: string }).invoice_id === args.invoice_id);
  }
  if (id === 'client_detail' && args?.client_id) return all;
  if (id === 'search' && args?.q) {
    const q = String(args.q).toLowerCase().trim();
    if (!q) return [];
    return (SAMPLE.search as { label: string; sublabel: string }[]).filter(
      (x) => x.label.toLowerCase().includes(q) || x.sublabel.toLowerCase().includes(q),
    );
  }
  return all;
}

export function useQuery<T>(id: string, args?: Record<string, unknown>, opts?: { enabled?: boolean }) {
  const enabled = opts?.enabled ?? true;
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(enabled && STATE !== 'error');
  useEffect(() => {
    if (!enabled) return;
    setLoading(true);
    const t = setTimeout(() => {
      setRows((STATE === 'empty' && !KEEP_WHEN_EMPTY.has(id) ? [] : queryRows(id, args)) as T[]);
      setLoading(false);
    }, 80);
    return () => clearTimeout(t);
  }, [id, JSON.stringify(args), enabled]);
  return {
    rows,
    loading,
    error: enabled && STATE === 'error' ? MOCK_ERROR : null,
    refetch: async () => {
      const next = queryRows(id, args) as T[];
      setRows([...next]);
      return table(next);
    },
    data: null,
  };
}

export function useAction(_id?: string) {
  return { run: async () => table([{ id: INVOICE_ID }]), loading: false, error: null };
}

export function toast(message?: string) {
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.textContent = message ?? '';
  el.style.cssText = 'position:fixed;bottom:8px;left:8px;z-index:9999;background:#fff;color:#000;padding:4px 8px';
  document.body.appendChild(el);
}

export const config = { app: 'billing', app_id: 'billing', name: 'Flutics', version: '0.1.0', toolchain: '2026.10' };

export function useUser() {
  return { id: '1', name: 'Equipe financeiro', email: 'financeiro@lumina.test' };
}

export function Link({
  to = '/',
  children,
  className,
  style,
  onClick,
}: {
  to?: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  onClick?: (e: MouseEvent) => void;
}) {
  return (
    <a
      href={`#${to}`}
      className={className}
      style={style}
      onClick={(e) => {
        e.preventDefault();
        navigateApp(to);
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}
export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;
export async function query<T = unknown>(id: string, args?: Record<string, unknown>) {
  const rows = (STATE === 'empty' && !KEEP_WHEN_EMPTY.has(id) ? [] : queryRows(id, args)) as T[];
  return table(rows);
}
export async function action(id?: string, args?: Record<string, unknown>) {
  const log = (window as unknown as { __actions?: { id?: string; args?: Record<string, unknown> }[] }).__actions ?? [];
  log.push({ id, args });
  (window as unknown as { __actions: typeof log }).__actions = log;
  const mailUnconfigured = new URLSearchParams(location.search).get('mail') === 'unconfigured';
  if ((id === 'email_invoice' || id === 'send_overdue_reminder') && mailUnconfigured) {
    throw Object.assign(new Error('email from address is not configured'), { status: 503, code: 'email_from_unconfigured' });
  }
  if (id === 'send_overdue_reminder' && args?.invoice_id) {
    const rows = SAMPLE.invoice_detail as { id: string; last_reminded_at?: string | null; reminder_count?: number }[];
    const row = rows.find((r) => r.id === args.invoice_id);
    if (row) {
      row.last_reminded_at = new Date().toISOString();
      row.reminder_count = (row.reminder_count ?? 0) + 1;
    }
  }
  return { columns: [], rows: [], row_count: 0, ms: 1 };
}

export const files = { save: async (d: unknown) => { (window as unknown as { __csv?: string }).__csv = typeof d === 'string' ? d : new TextDecoder().decode(d as Uint8Array); }, open: async () => {} };
export const saveFile = files.save;
export const openFile = files.open;
export function ready() {
  return Promise.resolve();
}
export function getUser() {
  return { id: '1', name: 'Equipe financeiro', email: 'financeiro@lumina.test' };
}
export function useTheme(): 'light' | 'dark' {
  return (document.documentElement.getAttribute('data-theme') as 'light' | 'dark') ?? 'light';
}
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
