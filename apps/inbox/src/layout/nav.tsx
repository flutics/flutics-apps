import type { ReactNode } from 'react';
import { ApiOutlined, LinkOutlined, MessageOutlined, SettingOutlined, ThunderboltOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; short?: string; icon: ReactNode };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Atendimento',
    items: [{ key: '/', label: 'Conversas', icon: <MessageOutlined /> }],
  },
  {
    title: 'Configuração',
    items: [
      { key: '/respostas', label: 'Respostas prontas', short: 'Respostas', icon: <ThunderboltOutlined /> },
      { key: '/canais', label: 'Canais', icon: <ApiOutlined /> },
      { key: '/conexoes', label: 'Conexões', icon: <LinkOutlined /> },
      { key: '/ajustes', label: 'Ajustes', icon: <SettingOutlined /> },
    ],
  },
];

export function activeKey(path: string): string {
  const key = NAV.flatMap((g) => g.items).find((it) => it.key !== '/' && path.startsWith(it.key));
  return key?.key ?? '/';
}
