/** Business Suite apps in flow order (H2). */
import { localizedList } from '../i18n';

export const SUITE_APPS = localizedList([
  { slug: 'sales', name: 'Sales', path: '/' },
  { slug: 'production', name: 'Production', path: '/overview' },
  { slug: 'shipping', name: 'Shipping', path: '/overview' },
  { slug: 'billing', name: 'Billing', path: '/' },
  { slug: 'inventory', name: 'Inventory', path: '/' },
  { slug: 'inbox', name: 'Inbox', path: '/' },
  { slug: 'command-center', name: 'Command Center', path: '/overview' },
  { slug: 'import', name: 'Import', path: '/' },
] as const);