import type { ReactNode } from 'react';
import { Table, theme } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { EmptyState, Panel, RowCard, useBreakpoint } from '../flutics-ui';

/** List page body: table on desktop, cards on phone, shared EmptyState. */
export function DataTable<T extends { id: string }>({
  rows,
  columns,
  card,
  empty,
}: {
  rows: T[];
  columns: ColumnsType<T>;
  card: (row: T) => ReactNode;
  empty: { icon: ReactNode; title: string; description: string };
}) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const emptyState = <EmptyState icon={empty.icon} title={empty.title} description={empty.description} />;
  if (mobile) {
    return rows.length ? (
      <div style={{ display: 'grid', gap: 8 }}>
        {rows.map((r) => (
          <RowCard key={r.id}>{card(r)}</RowCard>
        ))}
      </div>
    ) : (
      <Panel>{emptyState}</Panel>
    );
  }
  return (
    <Panel padded={false} style={{ overflow: 'hidden' }}>
      <Table<T>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        pagination={false}
        // antd paints the empty cell in disabled text; restore normal text for the EmptyState.
        locale={{ emptyText: <div style={{ color: token.colorText }}>{emptyState}</div> }}
      />
    </Panel>
  );
}
