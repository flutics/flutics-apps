import { useEffect, useState, type ReactNode, type CSSProperties, type MouseEvent } from 'react';
import dayjs from 'dayjs';
import { SAMPLE, INVOICE_ID } from '../fixtures/sampleData';

type BillTemplateMock = {
  id: string;
  supplier: string;
  document: string | null;
  category: string | null;
  amount_minor: number;
  frequency: string;
  next_due_date: string;
  end_date: string | null;
  status: string;
  notes: string | null;
  last_generated_at: string | null;
  generated_count: number;
};

type BillMock = {
  id: string;
  supplier: string;
  document: string | null;
  category: string | null;
  due: string;
  issued_on?: string | null;
  amount_minor: number;
  currency?: string | null;
  status: string;
  paid_on: string | null;
  po_id?: string | null;
  po_number?: string | null;
};

const todayIso = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });

function advanceMockDue(iso: string, freq: string): string {
  const d = dayjs(iso);
  if (freq === 'yearly') return d.add(1, 'year').format('YYYY-MM-DD');
  if (freq === 'quarterly') return d.add(3, 'month').format('YYYY-MM-DD');
  return d.add(1, 'month').format('YYYY-MM-DD');
}

function billTemplates(): BillTemplateMock[] {
  return SAMPLE.bill_templates_list as BillTemplateMock[];
}

function bills(): BillMock[] {
  return SAMPLE.bills_list as BillMock[];
}

function cashAging(): { side: string; id: string; ref_id: string; doc: string; party: string; due_date: string; open_minor: number }[] {
  return SAMPLE.cash_aging_items as { side: string; id: string; ref_id: string; doc: string; party: string; due_date: string; open_minor: number }[];
}

function mockGenerateBillTemplate(tpl: BillTemplateMock, expectedDue: string): string | null {
  if (tpl.status !== 'active' || tpl.next_due_date !== expectedDue) return null;
  if (tpl.end_date && tpl.next_due_date > tpl.end_date) {
    tpl.status = 'paused';
    return null;
  }
  const sk = `tpl:${tpl.id}:${tpl.next_due_date}`;
  const doc =
    tpl.document && tpl.document.trim()
      ? `${tpl.document.trim()} ${tpl.next_due_date.slice(0, 7)}`
      : tpl.supplier;
  let bill = bills().find((b) => b.document === doc && b.due === tpl.next_due_date && b.supplier === tpl.supplier);
  if (!bill) {
    bill = {
      id: `gen-${tpl.id}-${tpl.next_due_date}`,
      supplier: tpl.supplier,
      document: doc,
      category: tpl.category,
      due: tpl.next_due_date,
      issued_on: todayIso(),
      amount_minor: tpl.amount_minor,
      currency: 'BRL',
      status: 'open',
      paid_on: null,
      po_id: null,
      po_number: null,
    };
    bills().push(bill);
    cashAging().push({
      side: 'out',
      id: bill.id,
      ref_id: bill.id,
      doc: bill.document ?? tpl.supplier,
      party: tpl.supplier,
      due_date: bill.due,
      open_minor: bill.amount_minor,
    });
  }
  const next = advanceMockDue(tpl.next_due_date, tpl.frequency);
  tpl.generated_count += 1;
  tpl.last_generated_at = new Date().toISOString();
  tpl.next_due_date = next;
  if (tpl.end_date && next > tpl.end_date) tpl.status = 'paused';
  return bill.id;
}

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
  if (id === 'set_invoice_template_status' && args?.id) {
    const row = (SAMPLE.invoice_templates_list as { id: string; status: string }[]).find((t) => t.id === args.id);
    if (row && args.status) row.status = String(args.status);
  }
  if (id === 'set_bill_template_status' && args?.id) {
    const row = billTemplates().find((t) => t.id === args.id);
    if (row && args.status) row.status = String(args.status);
  }
  if (id === 'generate_due_bill_templates') {
    const today = todayIso();
    for (const tpl of [...billTemplates()]) {
      if (tpl.status !== 'active' || tpl.next_due_date > today) continue;
      if (tpl.end_date && tpl.next_due_date > tpl.end_date) continue;
      let guard = 0;
      while (tpl.status === 'active' && tpl.next_due_date <= today && guard < 12) {
        if (tpl.end_date && tpl.next_due_date > tpl.end_date) break;
        const due = tpl.next_due_date;
        mockGenerateBillTemplate(tpl, due);
        guard += 1;
      }
    }
  }
  if (id === 'generate_bill_template' && args?.template_id && args?.expected_due) {
    const tpl = billTemplates().find((t) => t.id === args.template_id);
    if (tpl) mockGenerateBillTemplate(tpl, String(args.expected_due).slice(0, 10));
  }
  if (id === 'save_bill_template' && args?.id) {
    const list = billTemplates();
    const idx = list.findIndex((t) => t.id === args.id);
    const row: BillTemplateMock = {
      id: String(args.id),
      supplier: String(args.supplier ?? ''),
      document: (args.document as string) || null,
      category: (args.category as string) || null,
      amount_minor: Number(args.amount_minor),
      frequency: String(args.frequency ?? 'monthly'),
      next_due_date: String(args.next_due_date).slice(0, 10),
      end_date: args.end_date ? String(args.end_date).slice(0, 10) : null,
      status: String(args.status ?? 'active'),
      notes: (args.notes as string) || null,
      last_generated_at: null,
      generated_count: 0,
    };
    if (idx >= 0) Object.assign(list[idx], row, { generated_count: list[idx].generated_count, last_generated_at: list[idx].last_generated_at });
    else list.push(row);
  }
  if (id === 'delete_bill_template' && args?.id) {
    const list = billTemplates();
    const idx = list.findIndex((t) => t.id === args.id);
    if (idx >= 0) list.splice(idx, 1);
  }
  if (id === 'generate_due_invoice_templates') {
    // harness noop: invoice generation is exercised via SQL tests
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

// Test/harness locale helpers: keep existing Portuguese assertions under the new i18n layer.
export type Locale = 'en' | 'pt-BR';
export const getLocale = (): Locale => 'pt-BR';
export const useLocale = (): Locale => 'pt-BR';
export const formatDate = (value: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  value == null || value === '' ? '—' : new Date(value).toLocaleDateString('pt-BR', typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { ...opts, timeZone: 'UTC' } : opts);
export const formatNumber = (value: number, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', opts).format(value);
export const formatCurrency = (value: number, currency: string, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, ...(opts || {}) }).format(value);
