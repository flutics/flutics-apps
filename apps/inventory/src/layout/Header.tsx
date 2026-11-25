import { Badge, Button, Input, Space, theme, Typography } from 'antd';
import { BellOutlined, QuestionCircleOutlined, SearchOutlined } from '@ant-design/icons';

export function HeaderBar({ onSearchOpen }: { onSearchOpen: () => void }) {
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
      }}
    >
      <div style={{ flex: 1, maxWidth: 480, margin: '0 auto' }}>
        <Input
          readOnly
          prefix={<SearchOutlined />}
          placeholder="Buscar itens, fornecedores, minutas…"
          suffix={
            <Typography.Text type="secondary" style={{ fontSize: 11 }}>
              ⌘K
            </Typography.Text>
          }
          onClick={onSearchOpen}
          style={{ cursor: 'pointer' }}
        />
      </div>
      <Space>
        <Typography.Text type="secondary">Lumina Bronze</Typography.Text>
        <Badge count={3} size="small">
          <Button type="text" icon={<BellOutlined />} aria-label="Notificações" />
        </Badge>
        <Button type="text" icon={<QuestionCircleOutlined />} aria-label="Ajuda" />
      </Space>
    </header>
  );
}