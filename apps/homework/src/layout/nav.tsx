import type { ReactNode } from 'react';
import { CheckSquareOutlined, FormOutlined, TeamOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; icon: ReactNode };

export const NAV: NavItem[] = [
  { key: '/', label: 'Turmas', icon: <TeamOutlined /> },
  { key: '/tarefas', label: 'Tarefas', icon: <FormOutlined /> },
  { key: '/correcao', label: 'Correção', icon: <CheckSquareOutlined /> },
];

export function activeKey(path: string): string {
  return NAV.find((n) => n.key !== '/' && path.startsWith(n.key))?.key ?? '/';
}
