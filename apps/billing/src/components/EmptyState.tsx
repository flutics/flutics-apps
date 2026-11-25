import { Button, Typography, theme } from 'antd';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
}) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        padding: token.paddingXL,
        textAlign: 'center',
        border: `1px dashed ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        background: token.colorBgContainer,
      }}
    >
      <Typography.Title level={5} style={{ marginTop: 0 }}>
        {title}
      </Typography.Title>
      {description ? (
        <Typography.Paragraph type="secondary" style={{ maxWidth: 420, margin: '0 auto' }}>
          {description}
        </Typography.Paragraph>
      ) : null}
      {action ? (
        <Button type="primary" onClick={action.onClick} style={{ marginTop: token.marginMD }}>
          {action.label}
        </Button>
      ) : null}
    </div>
  );
}