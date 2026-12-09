import { useSyncExternalStore, type ReactNode } from 'react';

const subscribe = (fn: () => void) => {
  window.addEventListener('hashchange', fn);
  return () => window.removeEventListener('hashchange', fn);
};

export function useAppRoute() {
  const path = useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#/, '') || '/');
  return { path, search: '' };
}

export function Link({ to = '/', className, children }: { to?: string; className?: string; children: ReactNode }) {
  return <a href={`#${to}`} className={className}>{children}</a>;
}

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const row = (slug: string, active: number, overdue = 0, due_soon = 0, h = 1) =>
  ({ slug, visible: true, active, overdue, due_soon, updated_at: hoursAgo(h) });
const locked = (slug: string) => ({ slug, visible: false, active: null, overdue: null, due_soon: null, updated_at: null });
const AREA_HEALTH = [
  row('marketing', 6, 0, 2, 26), row('sales', 14, 3, 2), row('billing', 21, 0, 4), row('purchasing', 5), row('inventory', 3, 1, 2),
  row('production', 9), row('shipping', 7), { ...row('hr', 0), updated_at: null }, locked('legal'),
];

export const action = async () => ({});
export const toast = () => undefined;

const RULES = [{ id: '1', scope: 'central', name: 'Produção', subsystem: 'production', app: null, description: 'Ordens atrasadas são críticas.', warn: 1, crit: 1, version: 1, enabled: true },
  { id: '2', scope: 'app', name: 'Alerta de estoque', subsystem: null, app: 'Estoque', description: 'Ruptura abre um alerta.', warn: null, crit: null, version: 1, enabled: true },
  { id: '3', scope: 'policy', name: 'Cancelamento de pedido', subsystem: null, app: null, description: 'Libera reservas.', warn: null, crit: null, version: 1, enabled: true }];

export function useQuery(id?: string) {
  if (id === 'rules') return { data: { rows: RULES }, rows: RULES, loading: false, error: null, refetch: async () => null };
  if (id === 'can_edit_rules') return { data: { rows: [{ admin: true }] }, rows: [{ admin: true }], loading: false, error: null, refetch: async () => null };
  const state = new URLSearchParams(window.location.search).get('state');
  if (state === 'error') return { data: null, rows: [], loading: false, error: new Error('Falha de teste'), refetch: async () => null };
  if (state === 'locked') {
    const rows = AREA_HEALTH.map((r) => locked(r.slug));
    return { data: { rows }, rows, loading: false, error: null, refetch: async () => null };
  }
  return { data: { rows: AREA_HEALTH }, rows: AREA_HEALTH, loading: false, error: null, refetch: async () => null };
}
