import type { ReactNode } from 'react';
import { theme } from 'antd';
import { Link, config, useAppRoute, useUser } from '@flutics/sdk';
import { Avatar, isDarkToken } from '../flutics-ui';
import { NAV, activeKey } from './nav';

export function Brand({ icon, fallbackName }: { icon: ReactNode; fallbackName: string }) {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span
        style={{
          width: 32,
          height: 32,
          borderRadius: 10,
          display: 'grid',
          placeItems: 'center',
          color: '#fff',
          fontSize: 16,
          background: `linear-gradient(135deg, ${token.colorPrimary}, ${token.colorPrimary}cc)`,
          boxShadow: `0 4px 10px ${token.colorPrimary}40`,
        }}
      >
        {icon}
      </span>
      <div style={{ lineHeight: 1.2 }}>
        <div style={{ fontWeight: 650, fontSize: 15, color: token.colorText }}>{config.name || fallbackName}</div>
        <div style={{ fontSize: 11.5, color: token.colorTextSecondary }}>Flutics</div>
      </div>
    </div>
  );
}

export function Sidebar({ brand }: { brand: ReactNode }) {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const user = useUser();
  const current = activeKey(route.path);

  return (
    <aside style={{ width: 240, flexShrink: 0, background: token.colorBgContainer, borderRight: `1px solid ${token.colorBorderSecondary}` }}>
      <div style={{ position: 'sticky', top: 0, height: '100vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '18px 18px 14px' }}>{brand}</div>
        <nav aria-label="Navegação principal" style={{ flex: 1, overflowY: 'auto', padding: '4px 10px' }}>
          {NAV.map((g) => (
            <div key={g.title} style={{ marginBottom: 18 }}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: token.colorTextSecondary, padding: '6px 10px' }}>
                {g.title}
              </div>
              {g.items.map((it) => {
                const active = current === it.key;
                return (
                  <Link
                    key={it.key}
                    to={it.key}
                    className={active ? 'inv-nav inv-nav-active' : 'inv-nav'}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      height: 38,
                      padding: '0 10px',
                      margin: '1px 0',
                      borderRadius: 9,
                      fontSize: 14,
                      fontWeight: active ? 600 : 500,
                      color: active && !isDarkToken(token) ? token.colorPrimary : token.colorText,
                      background: active ? `${token.colorPrimary}17` : undefined,
                    }}
                  >
                    <span style={{ fontSize: 15, display: 'inline-flex', color: active ? token.colorPrimary : token.colorTextSecondary }}>{it.icon}</span>
                    {it.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        {user && (
          <div style={{ margin: 12, padding: 10, borderRadius: 12, background: token.colorFillQuaternary, display: 'flex', gap: 10, alignItems: 'center' }}>
            <Avatar name={user.name} size={32} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.name}</div>
              <div style={{ fontSize: 12, color: token.colorTextSecondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.email}</div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
