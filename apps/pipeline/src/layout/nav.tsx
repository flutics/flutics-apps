import type { ReactNode } from 'react';
import { ProjectOutlined, SearchOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; icon: ReactNode };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Comercial',
    items: [
      { key: '/', label: 'Pipeline', icon: <ProjectOutlined /> },
      { key: '/busca', label: 'Busca', icon: <SearchOutlined /> },
    ],
  },
];

export function activeKey(path: string): string {
  return path.startsWith('/busca') ? '/busca' : '/';
}
