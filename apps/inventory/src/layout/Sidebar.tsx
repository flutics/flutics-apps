import { Badge, Layout, Menu, theme, Typography } from 'antd';
import {
  AlertOutlined,
  BuildOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  ShopOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Link, config, useAppRoute, useQuery, useUser } from '@flutics/sdk';

const { Sider } = Layout;

type KpiRow = { alerts_open: number; drafts_open: number };

export function Sidebar({ collapsed }: { collapsed?: boolean }) {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const user = useUser();
  const kpis = useQuery<KpiRow>('stock_kpis', {}, { enabled: true });

  const path = route.path || '/';
  const selected = path.startsWith('/item/')
    ? '/'
    : path.startsWith('/minutas')
      ? '/minutas'
      : path.startsWith('/fornecedores')
        ? '/fornecedores'
        : path;

  const alerts = Number(kpis.rows[0]?.alerts_open ?? 0);
  const drafts = Number(kpis.rows[0]?.drafts_open ?? 0);

  const items = [
    { key: '/', icon: <DatabaseOutlined />, label: <Link to="/">Estoque</Link> },
    { key: '/movimentar', icon: <SwapOutlined />, label: <Link to="/movimentar">Movimentar</Link> },
    {
      key: '/alertas',
      icon: <AlertOutlined />,
      label: (
        <Link to="/alertas">
          Alertas
          {alerts > 0 && (
            <Badge count={alerts} size="small" style={{ marginLeft: 8 }} color={token.colorError} />
          )}
        </Link>
      ),
    },
    {
      key: '/minutas',
      icon: <FileTextOutlined />,
      label: (
        <Link to="/minutas">
          Minutas
          {drafts > 0 && (
            <Badge count={drafts} size="small" style={{ marginLeft: 8 }} color={token.colorWarning} />
          )}
        </Link>
      ),
    },
    { key: '/montagem', icon: <BuildOutlined />, label: <Link to="/montagem">Montagem</Link> },
    { key: '/fornecedores', icon: <ShopOutlined />, label: <Link to="/fornecedores">Fornecedores</Link> },
  ];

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
            background: token.colorPrimary,
            color: '#fff',
            display: 'grid',
            placeItems: 'center',
            fontWeight: 700,
          }}
        >
          E
        </div>
        {!collapsed && (
          <div>
            <Typography.Text strong>{config.name}</Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              Operações
            </Typography.Text>
          </div>
        )}
      </div>
      <Menu
        mode="inline"
        className="flutics-menu"
        selectedKeys={[selected]}
        items={items}
        style={{ flex: 1, border: 'none' }}
      />
      {user && !collapsed && (
        <div
          style={{
            padding: token.paddingSM,
            margin: token.marginSM,
            borderRadius: token.borderRadius,
            background: token.colorFillQuaternary,
            display: 'flex',
            gap: token.marginSM,
            alignItems: 'center',
          }}
        >
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: 999,
              background: token.colorPrimaryBg,
              color: token.colorPrimary,
              display: 'grid',
              placeItems: 'center',
              fontWeight: 600,
              fontSize: 12,
              flexShrink: 0,
            }}
          >
            {user.name
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? '')
              .join('')}
          </div>
          <div>
          <Typography.Text strong style={{ display: 'block' }}>
            {user.name}
          </Typography.Text>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            compras
          </Typography.Text>
          </div>
        </div>
      )}
    </Sider>
  );
}