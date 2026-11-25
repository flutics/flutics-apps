import { Avatar, Layout, Menu, theme, Typography } from 'antd';
import {
  AccountBookOutlined,
  DollarOutlined,
  ImportOutlined,
  SettingOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from '@ant-design/icons';
import { Link, config, useAppRoute, useUser } from '@flutics/sdk';

const { Sider } = Layout;

const NAV = [
  { key: '/', icon: <DollarOutlined />, label: 'Recebíveis', to: '/' },
  { key: '/faturas', icon: <UnorderedListOutlined />, label: 'Faturas', to: '/faturas' },
  { key: '/clientes', icon: <TeamOutlined />, label: 'Clientes', to: '/clientes' },
  { key: '/pagamentos', icon: <AccountBookOutlined />, label: 'Pagamentos', to: '/pagamentos' },
  { key: '/importar', icon: <ImportOutlined />, label: 'Importar', to: '/importar' },
  { key: '/ajustes', icon: <SettingOutlined />, label: 'Ajustes', to: '/ajustes' },
];

function selectedKey(path: string): string {
  if (path === '/' || path === '') return '/';
  if (path.startsWith('/faturas')) return '/faturas';
  if (path.startsWith('/clientes')) return '/clientes';
  if (path.startsWith('/pagamentos')) return '/pagamentos';
  if (path.startsWith('/importar') || path.startsWith('/pedidos/')) return '/importar';
  if (path.startsWith('/ajustes')) return '/ajustes';
  return '/';
}

export function Sidebar({ collapsed }: { collapsed?: boolean }) {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const user = useUser();
  const path = route.path || '/';

  const items = NAV.map((n) => ({
    key: n.key,
    icon: n.icon,
    label: <Link to={n.to}>{n.label}</Link>,
  }));

  return (
    <Sider
      width={228}
      collapsed={collapsed}
      style={{
        background: token.colorBgContainer,
        borderRight: `1px solid ${token.colorBorderSecondary}`,
        position: 'sticky',
        top: 0,
        height: '100vh',
        overflow: 'auto',
      }}
    >
      <div style={{ padding: token.paddingMD, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: '#1d4ed8',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
            fontSize: 15,
          }}
        >
          F
        </div>
        {!collapsed && (
          <div>
            <Typography.Text strong style={{ fontSize: 15 }}>
              Faturamento
            </Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: -2 }}>
              {config.name}
            </Typography.Text>
          </div>
        )}
      </div>
      <Menu
        mode="inline"
        selectedKeys={[selectedKey(path)]}
        items={items}
        style={{ flex: 1, border: 'none', background: 'transparent' }}
      />
      {user && !collapsed && (
        <div
          style={{
            padding: token.paddingMD,
            margin: token.marginMD,
            borderRadius: token.borderRadiusLG,
            border: `1px solid ${token.colorBorderSecondary}`,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          <Avatar size={36} style={{ background: '#059669', flexShrink: 0 }}>
            {user.name
              ?.split(/\s+/)
              .map((w) => w[0])
              .join('')
              .slice(0, 2)
              .toUpperCase() || 'MT'}
          </Avatar>
          <div style={{ minWidth: 0 }}>
            <Typography.Text strong style={{ display: 'block', fontSize: 13 }} ellipsis>
              {user.name ?? 'Marina Tavares'}
            </Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              financeiro
            </Typography.Text>
          </div>
        </div>
      )}
    </Sider>
  );
}