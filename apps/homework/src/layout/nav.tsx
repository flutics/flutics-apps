import type { ReactNode } from 'react';
import { AppstoreOutlined, CheckSquareOutlined, ReadOutlined, SettingOutlined, TeamOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; short?: string; icon: ReactNode };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Ensino',
    items: [
      { key: '/', label: 'Painel', icon: <AppstoreOutlined /> },
      { key: '/turmas', label: 'Turmas', icon: <TeamOutlined /> },
      { key: '/notas', label: 'Notas', icon: <CheckSquareOutlined /> },
    ],
  },
  {
    title: 'Configuração',
    items: [{ key: '/ajustes', label: 'Ajustes', icon: <SettingOutlined /> }],
  },
];

/** Assignment detail lives under /avaliacoes but belongs to the Turmas section. */
export function activeKey(path: string): string {
  if (path.startsWith('/avaliacoes')) return '/turmas';
  const key = NAV.flatMap((g) => g.items).find((it) => it.key !== '/' && path.startsWith(it.key));
  return key?.key ?? '/';
}

export const READER_ICON = <ReadOutlined />;
