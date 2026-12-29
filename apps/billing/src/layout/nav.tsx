import type { ReactNode } from 'react';
import {
  BarChartOutlined,
  LineChartOutlined,
  AccountBookOutlined,
  AuditOutlined,
  FileDoneOutlined,
  DollarOutlined,
  ImportOutlined,
  NotificationOutlined,
  SettingOutlined,
  TeamOutlined,
  UnorderedListOutlined,
  SolutionOutlined,
  SyncOutlined,
  SwapOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';

export type NavItem = { key: string; label: string; icon: ReactNode; count?: number; tone?: 'danger' | 'warning' };

export function useNav(): { groups: { title: string; items: NavItem[] }[] } {
  return {
    groups: [
      {
        title: 'Financeiro',
        items: [
          { key: '/', label: 'Recebíveis', icon: <DollarOutlined /> },
          { key: '/faturas', label: 'Faturas', icon: <UnorderedListOutlined /> },
          { key: '/recorrentes', label: 'Recorrentes', icon: <SyncOutlined /> },
          { key: '/cobranca', label: 'Cobrança', icon: <NotificationOutlined /> },
          { key: '/clientes', label: 'Clientes', icon: <TeamOutlined /> },
          { key: '/pagar', label: 'Contas a pagar', icon: <SolutionOutlined /> },
          { key: '/aprovacoes', label: 'Aprovações', icon: <AuditOutlined /> },
          { key: '/caixa', label: 'Fluxo de caixa', icon: <LineChartOutlined /> },
          { key: '/resultado', label: 'Resultado', icon: <BarChartOutlined /> },
          { key: '/creditos', label: 'Notas de crédito', icon: <FileDoneOutlined /> },
          { key: '/pagamentos', label: 'Pagamentos', icon: <AccountBookOutlined /> },
          { key: '/conciliacao', label: 'Conciliação', icon: <SwapOutlined /> },
        ],
      },
      {
        title: 'Integração',
        items: [
          { key: '/importar', label: 'Importar', icon: <ImportOutlined /> },
          { key: '/automacoes', label: 'Automações', icon: <ThunderboltOutlined /> },
          { key: '/ajustes', label: 'Ajustes', icon: <SettingOutlined /> },
        ],
      },
    ],
  };
}

export function activeKey(path: string): string {
  const p = path || '/';
  if (p === '/' || p === '') return '/';
  if (p.startsWith('/faturas')) return '/faturas';
  if (p.startsWith('/clientes')) return '/clientes';
  if (p.startsWith('/pagamentos')) return '/pagamentos';
  if (p.startsWith('/importar') || p.startsWith('/pedidos/')) return '/importar';
  if (p.startsWith('/automacoes')) return '/automacoes';
  if (p.startsWith('/ajustes')) return '/ajustes';
  return `/${p.split('/')[1] ?? ''}`;
}