import { theme } from 'antd';
import { t } from '../i18n';
import { Link, useAppRoute } from '@flutics/sdk';
import { nav, activeKey } from './nav';

export function MobileTabBar() {
  const { token } = theme.useToken();
  const current = activeKey(useAppRoute().path);

  return (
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
      {nav().flatMap((g) => g.items).map((t) => {
        const on = current === t.key;
        return (
          <Link
            key={t.key}
            to={t.key}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 3,
              padding: '8px 2px 6px',
              fontSize: 11,
              fontWeight: on ? 600 : 500,
              color: on ? token.colorPrimary : token.colorTextSecondary,
            }}
          >
            <span style={{ fontSize: 19, lineHeight: 1 }}>{t.icon}</span>
            {t.short ?? t.label}
          </Link>
        );
      })}
    </nav>
  );
}
