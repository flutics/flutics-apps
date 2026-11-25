import { Badge, Button, Input, Space, theme, Typography } from 'antd';
import { AppstoreOutlined, BellOutlined, QuestionCircleOutlined, SearchOutlined } from '@ant-design/icons';

export function HeaderBar({ onSearchOpen, mobile }: { onSearchOpen: () => void; mobile?: boolean }) {
  const { token } = theme.useToken();
  return (
    <header
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: token.marginMD,
        padding: `${token.paddingSM}px ${token.paddingLG}px`,
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        background: token.colorBgContainer,
        position: 'sticky',
        top: 0,
        zIndex: 20,
      }}
    >
      <div style={{ flex: 1, maxWidth: mobile ? '100%' : 520, margin: mobile ? undefined : '0 auto' }}>
        <Input
          readOnly
          size="large"
          prefix={<SearchOutlined style={{ color: token.colorTextTertiary }} />}
          placeholder="Buscar pedidos, produtos, clientes, faturas…"
          suffix={
            <Typography.Text type="secondary" style={{ fontSize: 11, border: `1px solid ${token.colorBorder}`, borderRadius: 4, padding: '0 6px' }}>
              ⌘K
            </Typography.Text>
          }
          onClick={onSearchOpen}
          style={{ cursor: 'pointer', background: token.colorBgLayout }}
        />
      </div>
      {!mobile && (
        <Space size="middle">
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
            Lumina Bronze
          </Typography.Text>
          <Badge count={3} size="small">
            <Button type="text" icon={<BellOutlined />} aria-label="Notificações" />
          </Badge>
          <Button type="text" icon={<QuestionCircleOutlined />} aria-label="Ajuda" />
          <Button type="text" icon={<AppstoreOutlined />} aria-label="Aplicativos" />
        </Space>
      )}
    </header>
  );
}