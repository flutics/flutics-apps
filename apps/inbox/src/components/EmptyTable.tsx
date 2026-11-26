import type { ReactNode } from 'react';
import { Table, theme } from 'antd';
import { EmptyState, Panel } from '../flutics-ui';

/** Table frame with column headers shaped to the query row and an empty body until the query is wired. */
export function EmptyTable({ columns, icon, title, description }: { columns: { title: string; dataIndex: string }[]; icon: ReactNode; title: string; description: string }) {
  const { token } = theme.useToken();
  return (
    <Panel padded={false}>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={[]}
        pagination={false}
        scroll={{ x: 640 }}
        locale={{
          // antd paints the empty cell in disabled text; restore normal text for the EmptyState.
          emptyText: (
            <div style={{ color: token.colorText }}>
              <EmptyState icon={icon} title={title} description={description} />
            </div>
          ),
        }}
      />
    </Panel>
  );
}
