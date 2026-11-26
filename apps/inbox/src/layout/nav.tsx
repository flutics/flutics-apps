import type { ReactNode } from 'react';
import { CheckSquareOutlined, MessageOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; icon: ReactNode };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Atendimento',
    items: [
      { key: '/', label: 'Conversas', icon: <MessageOutlined /> },
      { key: '/tarefas', label: 'Tarefas', icon: <CheckSquareOutlined /> },
    ],
  },
];

export function activeKey(path: string): string {
  return path.startsWith('/tarefas') ? '/tarefas' : '/';
}
