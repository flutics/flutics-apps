import { OVERVIEW_ROWS } from '../fixtures/overviewRows';
import { useEffect, useState, type ReactNode, type CSSProperties, type MouseEvent } from 'react';
import { ORDER_ID, SAMPLE } from '../fixtures/sampleData';
import { accountReasons, contactReasons } from '../../src/domain/crmDedupe';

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

// The host pushes path changes into an open app; mimic it for hash edits.
window.addEventListener('hashchange', () => { route = initialRoute(); listeners.forEach((l) => l()); });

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
  can_merge: [{ merge: true }],
  can_set_targets: [{ allowed: true }],
  import_result: [{ id: 'imp-1', kind: 'contacts', created: 5, updated: 1, skipped: 2, failed: 0, details: [] }],
};

// The server computes these from saved records; the harness mirrors them with the same reason rules.
type Rec = { id: string } & Record<string, string | null | undefined>;
const pairs = (rows: Rec[], reasons: (a: Rec, b: Rec) => string[], fields: string[]) =>
  rows.flatMap((a, i) =>
    rows.slice(i + 1).flatMap((b) => {
      const r = reasons(a, b);
      const pick = (x: Rec) => Object.fromEntries(['id', ...fields].map((k) => [k, x[k] ?? null]));
      return r.length ? [{ a: pick(a), b: pick(b), reasons: r }] : [];
    }),
  );
const labelOf = (r: Rec) => String(r.full_name ?? r.trade_name ?? r.legal_name ?? '');
const matchesFor = (probe: Rec, rows: Rec[], reasons: (a: Rec, b: Rec) => string[], exclude?: unknown) =>
  rows.flatMap((r) => (r.id === exclude ? [] : [{ id: r.id, label: labelOf(r), reasons: reasons(probe, r) }])).filter((m) => m.reasons.length).slice(0, 5);
const CONTACT_FIELDS = ['full_name', 'job_title', 'email', 'phone', 'whatsapp', 'instagram_handle', 'owner_name'];
const ACCOUNT_FIELDS = ['legal_name', 'trade_name', 'tax_id', 'segment', 'status', 'payment_terms', 'owner_name'];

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
  const contacts = SAMPLE.contacts_list as Rec[];
  const accounts = SAMPLE.accounts_list as Rec[];
  if (id === 'contact_duplicate_pairs') return pairs(contacts, contactReasons, CONTACT_FIELDS);
  if (id === 'account_duplicate_pairs') return pairs(accounts, accountReasons, ACCOUNT_FIELDS);
  if (id === 'contacts_match') return matchesFor({ id: '', full_name: args?.name as string, email: args?.email as string, phone: args?.phone as string, whatsapp: args?.whatsapp as string }, contacts, contactReasons, args?.exclude_id);
  if (id === 'accounts_match') return matchesFor({ id: '', legal_name: args?.legal_name as string, trade_name: args?.trade_name as string, tax_id: args?.tax_id as string }, accounts, accountReasons, args?.exclude_id);
  if (id === 'import_contact_matches' || id === 'import_account_matches') {
    const isContact = id === 'import_contact_matches';
    return ((args?.rows as (Rec & { line: number })[]) ?? []).flatMap((r) => {
      const m = matchesFor(r, isContact ? contacts : accounts, isContact ? contactReasons : accountReasons)[0];
      return m ? [{ line: r.line, ...m }] : [];
    });
  }
  if (id === 'activities_list' && (args?.due_from || args?.due_to)) {
    return (all as { due_at: string | null }[]).filter((r) => r.due_at && (!args.due_from || r.due_at >= String(args.due_from)) && (!args.due_to || r.due_at < String(args.due_to)));
  }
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

export async function action(id?: string, args?: Record<string, unknown>) {
  const log = (window as unknown as { __actions?: { id?: string; args?: Record<string, unknown> }[] }).__actions ?? [];
  log.push({ id, args });
  (window as unknown as { __actions: typeof log }).__actions = log;
  if (id === 'accept_quote' && args?.quote_id) {
    const quote = (SAMPLE.quote_detail as { id: string; status?: string; order_id?: string; order_number?: string }[]).find((q) => q.id === args.quote_id);
    if (quote) {
      quote.status = 'accepted';
      quote.order_id = ORDER_ID;
      quote.order_number = 'PV-26-0142';
    }
  }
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
  return { id: 'u1', name: 'Equipe Comercial A', email: 'equipe@lumina-bronze.example.com' };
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

export const files = { save: async (d: unknown) => { (window as unknown as { __csv?: string }).__csv = typeof d === 'string' ? d : new TextDecoder().decode(d as Uint8Array); }, open: async () => {} };
export const saveFile = files.save;
export const openFile = files.open;
export function ready() {
  return Promise.resolve();
}
export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `/apps/sales${path === '/' ? '' : path}`;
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
