/** Business Suite apps in flow order (H2); names match pt-BR manifests. */
export const SUITE_APPS = [
  { slug: 'sales', name: 'Vendas', path: '/' },
  { slug: 'production', name: 'Produção', path: '/overview' },
  { slug: 'shipping', name: 'Expedição', path: '/overview' },
  { slug: 'billing', name: 'Faturamento', path: '/' },
  { slug: 'inventory', name: 'Estoque', path: '/' },
  { slug: 'inbox', name: 'Inbox', path: '/' },
  { slug: 'command-center', name: 'Centro de comando', path: '/overview' },
  { slug: 'import', name: 'Importação', path: '/' },
] as const;