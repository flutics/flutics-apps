import type { ReactNode } from 'react';
import { Space, Typography, theme } from 'antd';

export function PageHeader({ title, extra }: { title: ReactNode; extra?: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: token.marginSM,
        marginBottom: token.marginMD,
      }}
    >
      <Typography.Title level={3} style={{ margin: 0, fontWeight: 600 }}>
        {title}
      </Typography.Title>
      {extra ? <Space wrap>{extra}</Space> : null}
    </div>
  );
}