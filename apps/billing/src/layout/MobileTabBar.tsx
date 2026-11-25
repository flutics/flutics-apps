import { theme } from 'antd';
import {
  AccountBookOutlined,
  DollarOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { Link, useAppRoute } from '@flutics/sdk';

const TABS = [
  { key: '/', icon: <DollarOutlined />, label: 'Recebíveis', to: '/' },
  { key: '/faturas', icon: <UnorderedListOutlined />, label: 'Faturas', to: '/faturas' },
  { key: '/clientes', icon: <TeamOutlined />, label: 'Clientes', to: '/clientes' },
  { key: '/pagamentos', icon: <AccountBookOutlined />, label: 'Pagamentos', to: '/pagamentos' },
];

export function MobileTabBar() {
  const { token } = theme.useToken();
  const path = useAppRoute().path || '/';
  return (
    <nav
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        display: 'flex',
        justifyContent: 'space-around',
        padding: '8px 8px calc(8px + env(safe-area-inset-bottom))',
        background: token.colorBgContainer,
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        zIndex: 100,
      }}
    >
      {TABS.map((t) => {
        const active = path === t.key || (t.key !== '/' && path.startsWith(t.key));
        return (
          <Link
            key={t.key}
            to={t.to}
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 2,
              fontSize: 11,
              color: active ? token.colorPrimary : token.colorTextSecondary,
              textDecoration: 'none',
            }}
          >
            <span style={{ fontSize: 18 }}>{t.icon}</span>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}