import type { ReactNode } from 'react';
import type { TableProps } from 'antd';
import { Table } from 'antd';
import { useBreakpoint } from '../hooks/useBreakpoint';

export type ResponsiveTableProps<T extends object> = TableProps<T> & {
  /** When set and viewport ≤ mobileBreakpoint, render cards instead of the table. */
  mobileCard?: (record: T, index: number) => ReactNode;
  mobileBreakpoint?: number;
};

/** Desktop: ant Table. Phone: optional card list (H3). */
export function ResponsiveTable<T extends object>({
  mobileCard,
  mobileBreakpoint = 767,
  ...tableProps
}: ResponsiveTableProps<T>) {
  const phone = useBreakpoint(mobileBreakpoint);
  const rows = tableProps.dataSource ?? [];
  const rowKey = tableProps.rowKey;
  const keyOf = (row: T, i: number) => {
    if (!rowKey) return i;
    if (typeof rowKey === 'function') return rowKey(row);
    return (row as Record<string, unknown>)[rowKey as string] as React.Key;
  };
  if (phone && mobileCard && rows.length > 0) {
    return (
      <div style={{ display: 'grid', gap: 8, padding: 12 }}>
        {rows.map((row, i) => (
          <div key={keyOf(row, i)}>{mobileCard(row, i)}</div>
        ))}
      </div>
    );
  }
  return <Table {...tableProps} />;
}