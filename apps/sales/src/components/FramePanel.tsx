import type { ReactNode } from 'react';
import { Table, theme } from 'antd';
import { Panel } from './ui';

export type FrameColumn = { title: string; dataIndex: string; align?: 'right' };

/** Related-list panel: column headers shaped to the query row, empty body until the query is wired. */
export function FramePanel({ title, extra, columns, empty }: { title: ReactNode; extra?: ReactNode; columns: FrameColumn[]; empty: string }) {
  const { token } = theme.useToken();
  return (
    <Panel title={title} extra={extra} padded={false} style={{ overflow: 'hidden' }}>
      <Table
        size="small"
        rowKey="id"
        columns={columns}
        dataSource={[]}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: <div style={{ padding: '18px 0', color: token.colorTextSecondary, fontSize: 13 }}>{empty}</div> }}
      />
    </Panel>
  );
}
