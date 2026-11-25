import type { CSSProperties } from 'react';
import { theme } from 'antd';
import { EllipsisOutlined, FileTextOutlined, FundProjectionScreenOutlined, ShoppingOutlined } from '@ant-design/icons';
import { Link, useAppRoute } from '@flutics/sdk';

export function MobileTabBar() {
  const { token } = theme.useToken();
  const route = useAppRoute();
  const path = route.path || '/';

  const tabStyle = (keys: string[]): CSSProperties => {
    const active = keys.some((k) => (k === '/' ? path === '/' || path.startsWith('/pedidos') : path.startsWith(k)));
    return {
      flex: 1,
      textAlign: 'center',
      padding: '8px 4px',
      fontSize: 11,
      color: active ? token.colorPrimary : token.colorTextSecondary,
    };
  };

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
      <Link to="/" style={tabStyle(['/'])}>
        <ShoppingOutlined style={{ display: 'block', fontSize: 18 }} />
        Pedidos
      </Link>
      <Link to="/pipeline" style={tabStyle(['/pipeline'])}>
        <FundProjectionScreenOutlined style={{ display: 'block', fontSize: 18 }} />
        Pipeline
      </Link>
      <Link to="/orcamentos" style={tabStyle(['/orcamentos'])}>
        <FileTextOutlined style={{ display: 'block', fontSize: 18 }} />
        Orçamentos
      </Link>
      <Link to="/ajustes" style={tabStyle(['/produtos', '/empresas', '/contatos', '/ajustes'])}>
        <EllipsisOutlined style={{ display: 'block', fontSize: 18 }} />
        Mais
      </Link>
    </nav>
  );
}