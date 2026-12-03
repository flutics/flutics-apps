import type { ReactNode } from 'react';
import { AppstoreOutlined, RocketOutlined, SettingOutlined, UnorderedListOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; short?: string; icon: ReactNode };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Trabalho',
    items: [
      { key: '/', label: 'Quadro', icon: <AppstoreOutlined /> },
      { key: '/lista', label: 'Lista', icon: <UnorderedListOutlined /> },
      { key: '/sprints', label: 'Sprints', icon: <RocketOutlined /> },
    ],
  },
  {
    title: 'Configuração',
    items: [{ key: '/ajustes', label: 'Ajustes', icon: <SettingOutlined /> }],
  },
];

/** Issue detail belongs to the list/board section. */
export function activeKey(path: string): string {
  if (path.startsWith('/issue')) return '/lista';
  const key = NAV.flatMap((g) => g.items).find((it) => it.key !== '/' && path.startsWith(it.key));
  return key?.key ?? '/';
}
