import type { ReactNode } from 'react';
import { t } from '../i18n';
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
        title: t('Receive'),
        items: [
          { key: '/', label: t('Receivables'), icon: <DollarOutlined /> },
          { key: '/faturas', label: t('Invoices'), icon: <UnorderedListOutlined /> },
          { key: '/recorrentes', label: t('Recurring'), icon: <SyncOutlined /> },
          { key: '/cobranca', label: t('Collections'), icon: <NotificationOutlined /> },
          { key: '/creditos', label: t('Credit notes'), icon: <FileDoneOutlined /> },
          { key: '/pagamentos', label: t('Payments'), icon: <AccountBookOutlined /> },
        ],
      },
      {
        title: t('Pay'),
        items: [
          { key: '/pagar', label: t('Payables'), icon: <SolutionOutlined /> },
          { key: '/aprovacoes', label: t('Approvals'), icon: <AuditOutlined /> },
        ],
      },
      {
        title: t('Cash'),
        items: [
          { key: '/caixa', label: t('Cash flow'), icon: <LineChartOutlined /> },
          { key: '/conciliacao', label: t('Reconciliation'), icon: <SwapOutlined /> },
          { key: '/resultado', label: t('Income statement'), icon: <BarChartOutlined /> },
        ],
      },
      {
        title: t('Master data'),
        items: [{ key: '/clientes', label: t('Customers'), icon: <TeamOutlined /> }],
      },
      {
        title: t('System'),
        items: [
          { key: '/importar', label: t('Import'), icon: <ImportOutlined /> },
          { key: '/automacoes', label: t('Automations'), icon: <ThunderboltOutlined /> },
          { key: '/ajustes', label: t('Settings'), icon: <SettingOutlined /> },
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