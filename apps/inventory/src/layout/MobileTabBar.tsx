import { useState } from 'react';
import { t } from '../i18n';
import { Drawer, theme } from 'antd';
import { AlertOutlined, AppstoreOutlined, FileTextOutlined, MenuOutlined, RightOutlined, SwapOutlined } from '@ant-design/icons';
import { Link, navigateApp, useAppRoute } from '@flutics/sdk';
import { tabular, toneColors } from '../components/ui';
import { AppSwitcherSection } from '../flutics-ui';
import { activeKey, useNav } from './nav';

const PRIMARY = ['/', '/movimentar', '/alertas', '/minutas'];

export function MobileTabBar() {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const { groups, alerts, drafts } = useNav();
  const [more, setMore] = useState(false);
  const current = activeKey(route.path);

  const tabs = [
    { key: '/', label: t('Stock'), icon: <AppstoreOutlined /> },
    { key: '/movimentar', label: t('Movements'), icon: <SwapOutlined /> },
    { key: '/alertas', label: t('Alerts'), icon: <AlertOutlined />, count: alerts, tone: 'danger' as const },
    { key: '/minutas', label: t('Purchase drafts'), icon: <FileTextOutlined />, count: drafts, tone: 'warning' as const },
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
          const c = toneColors(token, tab.tone ?? 'neutral');
          return (
            <Link key={tab.key} to={tab.key} style={tabStyle(on)}>
              <span style={{ position: 'relative', fontSize: 19, lineHeight: 1 }}>
                {tab.icon}
                {tab.count ? (
                  <span style={{ ...tabular, position: 'absolute', top: -5, left: 13, minWidth: 16, height: 16, padding: '0 4px', borderRadius: 99, fontSize: 10, lineHeight: '16px', fontWeight: 700, textAlign: 'center', background: c.solid, color: '#fff', boxShadow: `0 0 0 2px ${token.colorBgContainer}` }}>
                    {tab.count}
                  </span>
                ) : null}
              </span>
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
        {groups.flatMap((g) => g.items).filter((it) => !PRIMARY.includes(it.key)).map((it) => (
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
