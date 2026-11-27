import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { SAMPLE } from '../fixtures/sampleData';

const listeners = new Set<() => void>();
const initialPath = window.location.hash.replace(/^#/, '') || '/';
let route = { path: initialPath.startsWith('/') ? initialPath : `/${initialPath}`, search: '' };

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
    return () => void listeners.delete(l);
  }, []);
  return route;
}

type Result<T> = { columns: { name: string; type: string }[]; rows: T[]; row_count: number; ms: number };
const table = <T,>(rows: T[]): Result<T> => ({ columns: [], rows, row_count: rows.length, ms: 1 });

// Screenshot states: ?state=loading|error|used|empty (empty = no link → "Link inválido").
const STATE = new URLSearchParams(window.location.search).get('state');

// Query ids the UI reads; these are imports from the Cadastro app. Composer wires them when the backend is ready.
function queryRows(id: string): unknown[] {
  switch (id) {
    case 'urna_link':
      return [STATE === 'used' ? { ...SAMPLE.link, used_at: '2026-11-26T14:10:00-03:00' } : SAMPLE.link];
    case 'urna_cargos':
      return SAMPLE.cargos;
    case 'urna_candidatos':
      return SAMPLE.candidatos;
    case 'urna_partidos':
      return SAMPLE.partidos;
    case 'urna_fotos':
      return SAMPLE.fotos;
    default:
      return [];
  }
}

const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });

export function useQuery<T = unknown>(id: string, _args?: Record<string, unknown>, opts?: { enabled?: boolean }) {
  const enabled = opts?.enabled !== false;
  if (enabled && STATE === 'loading') return { data: null, rows: [] as T[], loading: true, error: null, refetch: async () => null };
  if (enabled && STATE === 'error') return { data: null, rows: [] as T[], loading: false, error: MOCK_ERROR, refetch: async () => null };
  const rows = (enabled && STATE !== 'empty' ? queryRows(id) : []) as T[];
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(rows) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export function toast() {}

export const config = { app: 'urna', app_id: 'urna', name: 'Urna', version: '0.1.0', toolchain: '2026.10' };

export function useUser() {
  return null;
}

export function Link({ to = '/', children, style, className, onClick }: { to?: string; children: ReactNode; style?: CSSProperties; className?: string; onClick?: (e: MouseEvent) => void }) {
  return (
    <a
      href={`#${to}`}
      style={style}
      className={className}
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
