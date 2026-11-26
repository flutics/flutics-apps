import type { ReactNode } from 'react';
import { CheckSquareOutlined, EnvironmentOutlined, FileTextOutlined, MailOutlined, PhoneOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import { ACTIVITY_KIND_LABEL } from '../utils/labels';

const ICON: Record<string, ReactNode> = {
  call: <PhoneOutlined />,
  visit: <EnvironmentOutlined />,
  email: <MailOutlined />,
  note: <FileTextOutlined />,
  task: <CheckSquareOutlined />,
};

export function ActivityKind({ kind }: { kind: string }) {
  const { token } = theme.useToken();
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
      <span style={{ color: token.colorTextSecondary }}>{ICON[kind]}</span>
      {ACTIVITY_KIND_LABEL[kind] ?? kind}
    </span>
  );
}
