import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';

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

// Stage 1 skeleton: pages are layout-only and do not query yet. Stage 2 wires this to fixtures.
export function useQuery<T = unknown>() {
  return { data: table([] as T[]), rows: [] as T[], loading: false, error: null, refetch: async () => table([] as T[]) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export function toast() {}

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
