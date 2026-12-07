import type { ReactNode } from 'react';
import { theme } from 'antd';
import { BookOutlined } from '@ant-design/icons';
import { Link, config, useAppRoute } from '@flutics/sdk';
import { fluticsPageMainStyle, fluticsShellCss, useBreakpoint } from '../flutics-ui';
import { NAV, activeKey } from './nav';

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const current = activeKey(useAppRoute().path);

  const links = NAV.map((n) => {
    const on = current === n.key;
    return (
      <Link
        key={n.key}
        to={n.key}
        className="inv-nav"
        style={
          mobile
            ? { flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, padding: '8px 2px 6px', fontSize: 11, fontWeight: on ? 600 : 500, color: on ? token.colorPrimary : token.colorTextSecondary }
            : { display: 'flex', alignItems: 'center', gap: 10, height: 38, padding: '0 10px', margin: '1px 0', borderRadius: 9, fontSize: 14, fontWeight: on ? 600 : 500, color: on ? token.colorPrimary : token.colorText, background: on ? `${token.colorPrimary}17` : undefined }
        }
        aria-current={on ? 'page' : undefined}
      >
        <span style={{ fontSize: mobile ? 19 : 15, display: 'inline-flex' }}>{n.icon}</span>
        {n.label}
      </Link>
    );
  });

  const brand = (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span style={{ width: 32, height: 32, borderRadius: 10, display: 'grid', placeItems: 'center', color: '#fff', background: token.colorPrimary }}>
        <BookOutlined />
      </span>
      <span style={{ fontWeight: 650, fontSize: 15 }}>{config.name || 'Lição de casa'}</span>
    </div>
  );

  return (
    <>
      <style>{fluticsShellCss(token, 'hw-root')}</style>
      <div className="hw-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
        {!mobile && (
          <aside style={{ width: 232, flexShrink: 0, background: token.colorBgContainer, borderRight: `1px solid ${token.colorBorderSecondary}` }}>
            <div style={{ position: 'sticky', top: 0, padding: '18px 10px' }}>
              <div style={{ padding: '0 8px 16px' }}>{brand}</div>
              <nav aria-label="Navegação principal">{links}</nav>
            </div>
          </aside>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          {mobile && <header style={{ height: 56, display: 'flex', alignItems: 'center', padding: '0 14px', background: token.colorBgContainer, borderBottom: `1px solid ${token.colorBorderSecondary}` }}>{brand}</header>}
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && (
          <nav aria-label="Navegação" style={{ position: 'fixed', inset: 'auto 0 0 0', zIndex: 100, display: 'flex', background: token.colorBgContainer, borderTop: `1px solid ${token.colorBorderSecondary}`, paddingBottom: 'env(safe-area-inset-bottom)' }}>
            {links}
          </nav>
        )}
      </div>
    </>
  );
}
