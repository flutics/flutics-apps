import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';

const listeners = new Set<() => void>();
const initial = window.location.hash.replace(/^#/, '') || '/';
let route = { path: initial.startsWith('/') ? initial : `/${initial}`, search: '' };

export function navigateApp(appPath = '/') {
  route = { path: appPath, search: '' };
  window.history.pushState({}, '', `#${appPath}`);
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

export const config = { app: 'homework', app_id: 'homework', name: 'Lição de casa', version: '0.0.0', toolchain: '2026.10' };
export const useUser = () => null;
export const toast = () => {};
export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;

export function Link({ to = '/', children, style, className }: { to?: string; children: ReactNode; style?: CSSProperties; className?: string }) {
  return (
    <a href={`#${to}`} style={style} className={className} onClick={(e) => { e.preventDefault(); navigateApp(to); }}>
      {children}
    </a>
  );
}

// Present only so the shared UI kit's imports resolve; the skeleton reads nothing.
const none = { columns: [], rows: [], row_count: 0, ms: 0 };
export const useQuery = () => ({ data: none, rows: [], loading: false, error: null, refetch: async () => none });
export const query = async () => none;
export const action = async () => none;
