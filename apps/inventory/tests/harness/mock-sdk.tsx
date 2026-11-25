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
  alert_events_recent: [{ id: 'e1', kind: 'escalated', sku: 'DV-LIS', at: new Date().toISOString() }],
  get_settings: [{ singleton: 'main', auto_draft_on_alert: true, draft_approval_required: true }],
  drafts_list: SAMPLE.drafts_list,
  draft_detail: [{ id: 'd1', number: 'MC-26-0031', status: 'draft', supplier: 'Vidraria Horizonte', total_minor: 150000, currency: 'BRL' }],
  draft_lines: [{ id: 'l1', item_id: 'i1', sku: 'DV-LIS', item_name: 'Difusor vidro opalino Lis', qty: 60, qty_locked: false, unit_price_minor: 2500, line_total_minor: 150000 }],
  suppliers_list: SAMPLE.suppliers_list,
  supplier_detail: [{ id: 's1', name: 'Vidraria Horizonte', category: 'Vidros e difusores', city: 'Joinville', lead_time_days: 28, min_order_minor: 150000, currency: 'BRL', rating: 4 }],
  supplier_items_list: [{ id: 'si1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', price_minor: 2500, currency: 'BRL', moq: 10, preferred: true }],
  supplier_contacts_list: [{ id: 'c1', full_name: 'Marina Kostka', email: 'marina@vhorizonte.ind.br', receives_drafts: true }],
  supplier_drafts: SAMPLE.drafts_list.filter((d) => d.supplier === 'Vidraria Horizonte'),
  supplier_receipts: [],
  item_detail: [{ id: 'i1', sku: 'DV-LIS', name: 'Difusor vidro opalino Lis', kind: 'component', uom: 'un', min_qty: 40, reorder_qty: 60, active: true }],
  item_balances: [{ id: 'b1', location_name: 'Matriz — expedição', lot_key: '', on_hand: 22, reserved: 22, available: 0 }],
  item_movements: [{ id: 'm1', number: 'MV-2511-00001', kind: 'receipt', qty: 22, created_at: new Date().toISOString() }],
  item_reservations: [{ id: 'r1', order_number: 'PV-24088', qty: 22, status: 'active' }],
  item_suppliers: [{ id: 'si1', supplier: 'Vidraria Horizonte', price_minor: 2500, moq: 10, preferred: true }],
  movements_recent: [{ id: 'm1', number: 'MV-2511-00001', kind: 'receipt', qty: 412, sku: 'LG-CUSN10' }],
  assembly_queue: SAMPLE.assembly_queue,
  search: [
    { kind: 'item', id: 'i1', label: 'DV-LIS', subtitle: 'Difusor vidro opalino Lis', ref: 'i1' },
    { kind: 'supplier', id: 's1', label: 'Vidraria Horizonte', subtitle: 'Vidros e difusores', ref: 's1' },
    { kind: 'draft', id: 'd1', label: 'MC-26-0031', subtitle: 'Vidraria Horizonte', ref: 'd1' },
    { kind: 'alert', id: 'a1', label: 'DV-LIS', subtitle: 'shortage', ref: 'a1' },
  ],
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