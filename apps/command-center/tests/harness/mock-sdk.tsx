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
