import { useSyncExternalStore, type ReactNode } from 'react';
import { message } from 'antd';

const subscribe = (fn: () => void) => { window.addEventListener('hashchange', fn); return () => window.removeEventListener('hashchange', fn); };

export function useAppRoute() {
  const path = useSyncExternalStore(subscribe, () => window.location.hash.replace(/^#/, '') || '/');
  return { path, search: '' };
}
export function navigateApp(path = '/') { window.location.hash = path; }
export function Link({ to = '/', className, children }: { to?: string; className?: string; children: ReactNode }) {
  return <a href={`#${to}`} className={className}>{children}</a>;
}
export function toast(text: string, kind: 'success' | 'error' = 'success') { void message[kind](text); }
