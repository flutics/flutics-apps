import { message } from 'antd';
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

// Query ids the UI reads; Composer adds matching flutics.yaml queries later.
function queryRows(id: string, args?: Record<string, unknown>): unknown[] {
  switch (id) {
    case 'cargos':
      return SAMPLE.cargos;
    case 'partidos':
      return SAMPLE.partidos;
    case 'fotos':
      return SAMPLE.fotos;
    case 'candidatos':
      return args?.cargo_id ? SAMPLE.candidatos.filter((c) => c.cargo_id === args.cargo_id) : SAMPLE.candidatos;
    case 'links':
      return SAMPLE.links;
    case 'resultados':
      return SAMPLE.resultados;
    case 'lista_votos':
      return SAMPLE.votos;
    default:
      return [];
  }
}

// Screenshot states: ?state=empty|loading|error. Empty keeps cargos so grouped views still render.
const STATE = new URLSearchParams(window.location.search).get('state');
const KEEP_WHEN_EMPTY = new Set(['cargos']);
const MOCK_ERROR = Object.assign(new Error('Falha de rede ao consultar o servidor.'), { name: 'FluticsError', code: 'network' });

export function useQuery<T = unknown>(id: string, args?: Record<string, unknown>, opts?: { enabled?: boolean }) {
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

export function toast(text: string) {
  void message.info(text);
}

export const config = { app: 'cadastro', app_id: 'cadastro', name: 'Cadastro Eleitoral', version: '0.1.0', toolchain: '2026.10' };

export function useUser() {
  return { id: 'u-admin', name: 'Mesa Receptora', email: 'mesa@cadastro.example.com' };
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
