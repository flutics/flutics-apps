import { shellHref } from '@flutics/sdk';
import type { Slug } from './data';

const SUBSYSTEM_APP: Partial<Record<Slug, string>> = { purchasing: 'inventory', hr: 'people' };

export function subsystemToAppSlug(subsystem: Slug): string {
  return SUBSYSTEM_APP[subsystem] ?? subsystem;
}

/** Shell URL for another Flutics app (and optional in-app path). */
export function appHref(appSlug: string, subpath = ''): string {
  const own = shellHref('/');
  const path = subpath ? (subpath.startsWith('/') ? subpath : `/${subpath}`) : '';
  if (own.includes('/apps/command-center')) {
    return own.replace('/apps/command-center', `/apps/${appSlug}`).replace(/\/$/, '') + path;
  }
  return `/apps/${appSlug}${path}`;
}