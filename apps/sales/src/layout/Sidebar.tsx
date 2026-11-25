import { Avatar, Layout, Menu, theme, Typography } from 'antd';
import {
  ApartmentOutlined,
  ContactsOutlined,
  FileTextOutlined,
  FundProjectionScreenOutlined,
  SettingOutlined,
  ShoppingOutlined,
  TagOutlined,
} from '@ant-design/icons';
import { Link, config, useAppRoute, useUser } from '@flutics/sdk';

const { Sider } = Layout;

const NAV = [
  { key: '/pipeline', icon: <FundProjectionScreenOutlined />, label: 'Pipeline', to: '/pipeline' },
  { key: '/', icon: <ShoppingOutlined />, label: 'Pedidos', to: '/' },
  { key: '/empresas', icon: <ApartmentOutlined />, label: 'Empresas', to: '/empresas' },
  { key: '/contatos', icon: <ContactsOutlined />, label: 'Contatos', to: '/contatos' },
  { key: '/produtos', icon: <TagOutlined />, label: 'Produtos', to: '/produtos' },
  { key: '/orcamentos', icon: <FileTextOutlined />, label: 'Orçamentos', to: '/orcamentos' },
  { key: '/ajustes', icon: <SettingOutlined />, label: 'Ajustes', to: '/ajustes' },
];

function selectedKey(path: string): string {
  if (path === '/' || path === '') return '/';
  if (path.startsWith('/pedidos')) return '/';
  if (path.startsWith('/orcamentos')) return '/orcamentos';
  if (path.startsWith('/produtos')) return '/produtos';
  if (path.startsWith('/empresas')) return '/empresas';
  if (path.startsWith('/contatos')) return '/contatos';
  if (path.startsWith('/pipeline')) return '/pipeline';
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
            background: '#2563EB',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
            fontSize: 15,
          }}
        >
          V
        </div>
        {!collapsed && (
          <div>
            <Typography.Text strong style={{ fontSize: 15 }}>
              Vendas
            </Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12, marginTop: -2 }}>
              {config.name}
            </Typography.Text>
          </div>
        )}
      </div>
      <Menu mode="inline" selectedKeys={[selectedKey(path)]} items={items} style={{ flex: 1, border: 'none', background: 'transparent' }} />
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
              vendas
            </Typography.Text>
          </div>
        </div>
      )}
    </Sider>
  );
}