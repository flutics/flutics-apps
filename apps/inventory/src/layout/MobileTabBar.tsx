import type { CSSProperties } from 'react';
import { Badge, theme } from 'antd';
import {
  AlertOutlined,
  DatabaseOutlined,
  EllipsisOutlined,
  FileTextOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { Link, useAppRoute, useQuery } from '@flutics/sdk';

type KpiRow = { alerts_open: number; drafts_open: number };

export function MobileTabBar() {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const kpis = useQuery<KpiRow>('stock_kpis');
  const alerts = Number(kpis.rows[0]?.alerts_open ?? 0);
  const drafts = Number(kpis.rows[0]?.drafts_open ?? 0);
  const path = route.path || '/';

  const tabStyle = (key: string): CSSProperties => ({
    flex: 1,
    textAlign: 'center',
    padding: '8px 4px',
    fontSize: 11,
    color: path === key || (key === '/' && path.startsWith('/item/')) ? token.colorPrimary : token.colorTextSecondary,
  });

  return (
    <nav
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        display: 'flex',
        background: token.colorBgContainer,
        borderTop: `1px solid ${token.colorBorderSecondary}`,
        zIndex: 100,
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      <Link to="/" style={tabStyle('/')}>
        <DatabaseOutlined style={{ display: 'block', fontSize: 18 }} />
        Estoque
      </Link>
      <Link to="/movimentar" style={tabStyle('/movimentar')}>
        <SwapOutlined style={{ display: 'block', fontSize: 18 }} />
        Movimentar
      </Link>
      <Link to="/alertas" style={tabStyle('/alertas')}>
        <Badge count={alerts} size="small" offset={[4, -2]}>
          <AlertOutlined style={{ display: 'block', fontSize: 18 }} />
        </Badge>
        Alertas
      </Link>
      <Link to="/minutas" style={tabStyle('/minutas')}>
        <Badge count={drafts} size="small" offset={[4, -2]} color={token.colorWarning}>
          <FileTextOutlined style={{ display: 'block', fontSize: 18 }} />
        </Badge>
        Minutas
      </Link>
      <Link to="/fornecedores" style={tabStyle('/more')}>
        <EllipsisOutlined style={{ display: 'block', fontSize: 18 }} />
        Mais
      </Link>
    </nav>
  );
}