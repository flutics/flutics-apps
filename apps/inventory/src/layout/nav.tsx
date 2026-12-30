import type { ReactNode } from 'react';
import { t } from '../i18n';
import {
  AlertOutlined,
  AppstoreOutlined,
  BuildOutlined,
  InboxOutlined,
  RollbackOutlined,
  NumberOutlined,
  AuditOutlined,
  VerticalAlignBottomOutlined,
  FileTextOutlined,
  ShopOutlined,
  SwapOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../hooks/useRun';

export type NavItem = { key: string; label: string; icon: ReactNode; count?: number; tone?: 'danger' | 'warning' };

type KpiRow = { alerts_open: number; drafts_open: number };

export function useNav(): { groups: { title: string; items: NavItem[] }[]; alerts: number; drafts: number } {
  const kpis = useQuery<KpiRow>('stock_kpis');
  useRefetchOnChange(kpis);
  const alerts = Number(kpis.rows[0]?.alerts_open ?? 0);
  const drafts = Number(kpis.rows[0]?.drafts_open ?? 0);
  return {
    alerts,
    drafts,
    groups: [
      {
        title: t('Operations'),
        items: [
          { key: '/', label: t('Stock'), icon: <AppstoreOutlined /> },
          { key: '/movimentar', label: t('Movements'), icon: <SwapOutlined /> },
          { key: '/contagem', label: t('Counts'), icon: <NumberOutlined /> },
          { key: '/inventario', label: t('Stocktake'), icon: <AuditOutlined /> },
          { key: '/montagem', label: t('Assembly'), icon: <BuildOutlined /> },
          { key: '/estornos', label: t('Reversals'), icon: <RollbackOutlined /> },
        ],
      },
      {
        title: t('Purchasing'),
        items: [
          { key: '/alertas', label: t('Alerts'), icon: <AlertOutlined />, count: alerts, tone: 'danger' },
          { key: '/minutas', label: t('Purchase drafts'), icon: <FileTextOutlined />, count: drafts, tone: 'warning' },
          { key: '/minimos', label: t('Reorder levels'), icon: <VerticalAlignBottomOutlined /> },
          { key: '/recebimento', label: t('Receiving'), icon: <InboxOutlined /> },
          { key: '/fornecedores', label: t('Suppliers'), icon: <ShopOutlined /> },
        ],
      },
      {
        title: t('System'),
        items: [{ key: '/automacoes', label: t('Automations'), icon: <ThunderboltOutlined /> }],
      },
    ],
  };
}

export function activeKey(path: string): string {
  const p = path || '/';
  if (p === '/' || p.startsWith('/item/')) return '/';
  const seg = `/${p.split('/')[1]}`;
  return seg;
}
