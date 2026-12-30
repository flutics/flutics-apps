import type { ReactNode } from 'react';
import { t } from '../i18n';
import { ApiOutlined, LinkOutlined, MessageOutlined, SettingOutlined, ThunderboltOutlined } from '@ant-design/icons';

export type NavItem = { key: string; label: string; short?: string; icon: ReactNode };

export const nav = (): { title: string; items: NavItem[] }[] => [
  {
    title: t('Support'),
    items: [{ key: '/', label: t('Conversations'), icon: <MessageOutlined /> }],
  },
  {
    title: t('Settings'),
    items: [
      { key: '/respostas', label: t('Canned replies'), short: t('Replies'), icon: <ThunderboltOutlined /> },
      { key: '/canais', label: t('Channels'), icon: <ApiOutlined /> },
      { key: '/conexoes', label: t('Connections'), icon: <LinkOutlined /> },
      { key: '/ajustes', label: t('Settings'), icon: <SettingOutlined /> },
    ],
  },
];

export function activeKey(path: string): string {
  const key = nav().flatMap((g) => g.items).find((it) => it.key !== '/' && path.startsWith(it.key));
  return key?.key ?? '/';
}
