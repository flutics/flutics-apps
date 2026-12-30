import type { ReactNode } from 'react';
import { t } from '../i18n';
import {
  ApartmentOutlined,
  BarChartOutlined,
  ContactsOutlined,
  FileTextOutlined,
  FundProjectionScreenOutlined,
  MergeCellsOutlined,
  NodeIndexOutlined,
  SettingOutlined,
  ThunderboltOutlined,
  RocketOutlined,
  ScheduleOutlined,
  ShoppingOutlined,
  PercentageOutlined,
  TagOutlined,
} from '@ant-design/icons';

export type NavItem = { key: string; label: string; icon: ReactNode; count?: number; tone?: 'danger' | 'warning' };

export function useNav(): { groups: { title: string; items: NavItem[] }[] } {
  return {
    groups: [
      {
        title: t('Sales'),
        items: [
          { key: '/leads', label: 'Leads', icon: <RocketOutlined /> },
          { key: '/pipeline', label: 'Pipeline', icon: <FundProjectionScreenOutlined /> },
          { key: '/', label: t('Orders'), icon: <ShoppingOutlined /> },
          { key: '/acompanhamento', label: t('Tracking'), icon: <NodeIndexOutlined /> },
          { key: '/orcamentos', label: t('Quotes'), icon: <FileTextOutlined /> },
          { key: '/atividades', label: t('Activities'), icon: <ScheduleOutlined /> },
          { key: '/relatorios', label: t('Reports'), icon: <BarChartOutlined /> },
        ],
      },
      {
        title: t('Records'),
        items: [
          { key: '/empresas', label: t('Companies'), icon: <ApartmentOutlined /> },
          { key: '/contatos', label: t('Contacts'), icon: <ContactsOutlined /> },
          { key: '/produtos', label: t('Products'), icon: <TagOutlined /> },
          { key: '/tabelas-de-preco', label: t('Price lists'), icon: <PercentageOutlined /> },
          { key: '/duplicados', label: t('Duplicates'), icon: <MergeCellsOutlined /> },
        ],
      },
      {
        title: t('System'),
        items: [
          { key: '/automacoes', label: t('Automations'), icon: <ThunderboltOutlined /> },
          { key: '/ajustes', label: t('Settings'), icon: <SettingOutlined /> },
        ],
      },
    ],
  };
}

export function activeKey(path: string): string {
  const p = path || '/';
  if (p === '/' || p.startsWith('/pedidos')) return '/';
  if (p.startsWith('/producao/capacidade')) return '/producao/capacidade';
  if (p.startsWith('/producao')) return '/producao';
  if (p.startsWith('/acompanhamento')) return '/acompanhamento';
  if (p.startsWith('/orcamentos')) return '/orcamentos';
  if (p.startsWith('/produtos')) return '/produtos';
  if (p.startsWith('/tabelas-de-preco')) return '/tabelas-de-preco';
  if (p.startsWith('/empresas')) return '/empresas';
  if (p.startsWith('/contatos')) return '/contatos';
  if (p.startsWith('/duplicados')) return '/duplicados';
  if (p.startsWith('/pipeline')) return '/pipeline';
  if (p.startsWith('/atividades')) return '/atividades';
  if (p.startsWith('/automacoes')) return '/automacoes';
  if (p.startsWith('/ajustes')) return '/ajustes';
  return `/${p.split('/')[1] ?? ''}`;
}
