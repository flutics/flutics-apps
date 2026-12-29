import type { ReactNode } from 'react';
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
        title: 'Operação',
        items: [
          { key: '/', label: 'Estoque', icon: <AppstoreOutlined /> },
          { key: '/movimentar', label: 'Movimentar', icon: <SwapOutlined /> },
          { key: '/contagem', label: 'Contagem', icon: <NumberOutlined /> },
          { key: '/inventario', label: 'Inventário', icon: <AuditOutlined /> },
          { key: '/montagem', label: 'Montagem', icon: <BuildOutlined /> },
          { key: '/estornos', label: 'Estornos', icon: <RollbackOutlined /> },
        ],
      },
      {
        title: 'Compras',
        items: [
          { key: '/alertas', label: 'Alertas', icon: <AlertOutlined />, count: alerts, tone: 'danger' },
          { key: '/minutas', label: 'Minutas', icon: <FileTextOutlined />, count: drafts, tone: 'warning' },
          { key: '/minimos', label: 'Mínimos', icon: <VerticalAlignBottomOutlined /> },
          { key: '/recebimento', label: 'Recebimento', icon: <InboxOutlined /> },
          { key: '/fornecedores', label: 'Fornecedores', icon: <ShopOutlined /> },
        ],
      },
      {
        title: 'Sistema',
        items: [{ key: '/automacoes', label: 'Automações', icon: <ThunderboltOutlined /> }],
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
