import { useEffect, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react';

// Skeleton harness: routing and user only; no queries yet.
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

export const config = { app: 'pipeline', app_id: 'pipeline', name: 'Pipeline', version: '0.1.0', toolchain: '2026.10' };

export function useUser() {
  return { id: '1', name: 'Marina Tavares', email: 'marina@example.com' };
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
