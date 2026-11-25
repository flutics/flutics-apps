import { Button, Input, Layout, Space, theme, Typography } from 'antd';
import { MenuOutlined, SearchOutlined } from '@ant-design/icons';

const { Header } = Layout;

export function HeaderBar({ onSearchOpen, mobile }: { onSearchOpen: () => void; mobile?: boolean }) {
  const { token } = theme.useToken();
  return (
    <Header
      style={{
        background: token.colorBgContainer,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        padding: mobile ? '0 16px' : '0 24px',
        height: 56,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      {mobile ? (
        <Button type="text" icon={<MenuOutlined />} aria-label="Menu" />
      ) : (
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          Lumina Bronze Iluminação
        </Typography.Text>
      )}
      <Space style={{ flex: 1, maxWidth: mobile ? '100%' : 480, marginLeft: mobile ? 0 : 'auto' }}>
        <Input
          readOnly
          onClick={onSearchOpen}
          prefix={<SearchOutlined />}
          placeholder="Buscar faturas, clientes, pedidos…"
          style={{ cursor: 'pointer', borderRadius: 10 }}
        />
        {!mobile && (
          <Typography.Text type="secondary" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
            ⌘K
          </Typography.Text>
        )}
      </Space>
    </Header>
  );
}