import { Card, Skeleton, Space, theme } from 'antd';

export function PageSkeleton({ rows = 6 }: { rows?: number }) {
  const { token } = theme.useToken();
  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Skeleton.Input active style={{ width: 200, height: 28 }} />
      <Card style={{ borderRadius: token.borderRadiusLG }}>
        <Skeleton active paragraph={{ rows: 1 }} />
      </Card>
      <Card style={{ borderRadius: token.borderRadiusLG }}>
        <Skeleton active paragraph={{ rows }} />
      </Card>
    </Space>
  );
}