import { Badge, Button, Input, Layout, theme, Typography } from 'antd';
import { AppstoreOutlined, BellOutlined, QuestionCircleOutlined, SearchOutlined } from '@ant-design/icons';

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
      <div style={{ flex: 1, maxWidth: mobile ? '100%' : 520, margin: mobile ? undefined : '0 auto' }}>
        <Input
          readOnly
          size="large"
          onClick={onSearchOpen}
          prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
          placeholder="Buscar faturas, clientes, pedidos…"
          suffix={
            !mobile ? (
              <Typography.Text
                type="secondary"
                style={{ fontSize: 11, border: `1px solid ${token.colorBorder}`, borderRadius: 4, padding: '0 6px' }}
              >
                ⌘K
              </Typography.Text>
            ) : undefined
          }
          style={{ cursor: 'pointer', background: token.colorBgLayout }}
        />
      </div>
      {!mobile && (
        <Typography.Text type="secondary" style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 12 }}>
          Lumina Bronze
          <Badge count={2} size="small">
            <Button type="text" icon={<BellOutlined />} aria-label="Notificações" />
          </Badge>
          <Button type="text" icon={<QuestionCircleOutlined />} aria-label="Ajuda" />
          <Button type="text" icon={<AppstoreOutlined />} aria-label="Aplicativos" />
        </Typography.Text>
      )}
    </Header>
  );
}