import { Layout, Menu, theme, Typography } from 'antd';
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
  { key: '/', icon: <ShoppingOutlined />, label: 'Pedidos', to: '/' },
  { key: '/pipeline', icon: <FundProjectionScreenOutlined />, label: 'Pipeline', to: '/pipeline' },
  { key: '/orcamentos', icon: <FileTextOutlined />, label: 'Orçamentos', to: '/orcamentos' },
  { key: '/produtos', icon: <TagOutlined />, label: 'Produtos', to: '/produtos' },
  { key: '/empresas', icon: <ApartmentOutlined />, label: 'Empresas', to: '/empresas' },
  { key: '/contatos', icon: <ContactsOutlined />, label: 'Contatos', to: '/contatos' },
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
      width={220}
      collapsed={collapsed}
      style={{
        background: token.colorBgContainer,
        borderRight: `1px solid ${token.colorBorderSecondary}`,
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div style={{ padding: token.paddingMD, display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: 8,
            background: '#2563eb',
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
          }}
        >
          V
        </div>
        {!collapsed && (
          <div>
            <Typography.Text strong>{config.name}</Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Comercial
            </Typography.Text>
          </div>
        )}
      </div>
      <Menu mode="inline" selectedKeys={[selectedKey(path)]} items={items} style={{ flex: 1, border: 'none' }} />
      {user && !collapsed && (
        <div
          style={{
            padding: token.paddingSM,
            margin: token.marginSM,
            borderRadius: token.borderRadius,
            background: token.colorFillQuaternary,
          }}
        >
          <Typography.Text strong style={{ display: 'block' }}>
            {user.name}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            vendas
          </Typography.Text>
        </div>
      )}
    </Sider>
  );
}