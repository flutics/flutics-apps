import type { ReactNode } from 'react';
import {
  ApartmentOutlined,
  BarChartOutlined,
  CalendarOutlined,
  ToolOutlined,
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
        title: 'Vendas',
        items: [
          { key: '/leads', label: 'Leads', icon: <RocketOutlined /> },
          { key: '/pipeline', label: 'Pipeline', icon: <FundProjectionScreenOutlined /> },
          { key: '/', label: 'Pedidos', icon: <ShoppingOutlined /> },
          { key: '/acompanhamento', label: 'Acompanhamento', icon: <NodeIndexOutlined /> },
          { key: '/orcamentos', label: 'Orçamentos', icon: <FileTextOutlined /> },
          { key: '/atividades', label: 'Atividades', icon: <ScheduleOutlined /> },
          { key: '/relatorios', label: 'Relatórios', icon: <BarChartOutlined /> },
        ],
      },
      {
        title: 'Produção',
        items: [
          { key: '/producao', label: 'Ordens de produção', icon: <ToolOutlined /> },
          { key: '/producao/capacidade', label: 'Capacidade', icon: <CalendarOutlined /> },
        ],
      },
      {
        title: 'Cadastros',
        items: [
          { key: '/empresas', label: 'Empresas', icon: <ApartmentOutlined /> },
          { key: '/contatos', label: 'Contatos', icon: <ContactsOutlined /> },
          { key: '/produtos', label: 'Produtos', icon: <TagOutlined /> },
          { key: '/tabelas-de-preco', label: 'Tabelas de preços', icon: <PercentageOutlined /> },
          { key: '/duplicados', label: 'Duplicados', icon: <MergeCellsOutlined /> },
        ],
      },
      {
        title: 'Sistema',
        items: [
          { key: '/automacoes', label: 'Automações', icon: <ThunderboltOutlined /> },
          { key: '/ajustes', label: 'Ajustes', icon: <SettingOutlined /> },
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