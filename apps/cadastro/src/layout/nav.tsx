import type { ReactNode } from 'react';
import { BarChartOutlined, FlagOutlined, IdcardOutlined, LinkOutlined, PictureOutlined, ProfileOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; short?: string; icon: ReactNode };

export const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Cadastro',
    items: [
      { key: '/', label: 'Cargos', icon: <ProfileOutlined /> },
      { key: '/candidatos', label: 'Candidatos', icon: <IdcardOutlined /> },
      { key: '/partidos', label: 'Partidos', icon: <FlagOutlined /> },
      { key: '/fotos', label: 'Fotos', icon: <PictureOutlined /> },
    ],
  },
  {
    title: 'Votação',
    items: [
      { key: '/links', label: 'Links', icon: <LinkOutlined /> },
      { key: '/resultados', label: 'Resultados', icon: <BarChartOutlined /> },
    ],
  },
];

export function activeKey(path: string): string {
  const key = NAV.flatMap((g) => g.items).find((it) => it.key !== '/' && path.startsWith(it.key));
  return key?.key ?? '/';
}
