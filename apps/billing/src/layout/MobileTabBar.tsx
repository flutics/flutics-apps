import { useState } from 'react';
import { t } from '../i18n';
import { Drawer, theme } from 'antd';
import {
  AccountBookOutlined,
  DollarOutlined,
  MenuOutlined,
  RightOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { Link, navigateApp, useAppRoute } from '@flutics/sdk';
import { AppSwitcherSection } from '../flutics-ui';
import { activeKey, useNav } from './nav';

const PRIMARY = ['/', '/faturas', '/clientes', '/pagamentos'];

export function MobileTabBar() {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const { groups } = useNav();
  const [more, setMore] = useState(false);
  const current = activeKey(route.path);

  const tabs = [
    { key: '/', label: t('Receivables'), icon: <DollarOutlined /> },
    { key: '/faturas', label: t('Invoices'), icon: <UnorderedListOutlined /> },
    { key: '/clientes', label: t('Customers'), icon: <TeamOutlined /> },
    { key: '/pagamentos', label: t('Payments'), icon: <AccountBookOutlined /> },
  ];

  const color = (on: boolean) => (on ? token.colorPrimary : token.colorTextSecondary);
  const tabStyle = (on: boolean) => ({
    flex: 1,
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    gap: 3,
    padding: '8px 2px 6px',
    fontSize: 11,
    fontWeight: on ? 600 : 500,
    color: color(on),
    background: 'none',
    border: 0,
    font: 'inherit',
    cursor: 'pointer',
  });

  return (
    <>
      <nav
        className="no-print"
        aria-label={t('Main navigation')}
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          display: 'flex',
          background: `${token.colorBgContainer}f2`,
          backdropFilter: 'saturate(180%) blur(10px)',
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {tabs.map((tab) => {
          const on = current === tab.key;
          return (
            <Link key={tab.key} to={tab.key} style={tabStyle(on)}>
              <span style={{ fontSize: 19, lineHeight: 1 }}>{tab.icon}</span>
              {tab.label}
            </Link>
          );
        })}
        <button type="button" style={tabStyle(!PRIMARY.includes(current))} onClick={() => setMore(true)} aria-label={t('More options')}>
          <span style={{ fontSize: 19, lineHeight: 1 }}>
            <MenuOutlined />
          </span>
          {t('More')}
        </button>
      </nav>
      <Drawer
        open={more}
        onClose={() => setMore(false)}
        placement="bottom"
        height="auto"
        title={t('More')}
        styles={{ body: { padding: '8px 12px 24px' }, content: { borderRadius: '16px 16px 0 0' } }}
      >
        <AppSwitcherSection onNavigate={() => setMore(false)} />
        {groups
          .flatMap((g) => g.items)
          .filter((it) => !PRIMARY.includes(it.key))
          .map((it) => (
            <button
              key={it.key}
              type="button"
              onClick={() => {
                setMore(false);
                navigateApp(it.key);
              }}
              className="inv-rowcard"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                width: '100%',
                padding: '14px 12px',
                border: 0,
                borderRadius: 12,
                background: current === it.key ? `${token.colorPrimary}14` : 'none',
                color: token.colorText,
                font: 'inherit',
                fontSize: 15,
                fontWeight: 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span style={{ fontSize: 18, color: token.colorPrimary }}>{it.icon}</span>
              <span style={{ flex: 1 }}>{it.label}</span>
              <RightOutlined style={{ fontSize: 12, color: token.colorTextTertiary }} />
            </button>
          ))}
      </Drawer>
    </>
  );
}
