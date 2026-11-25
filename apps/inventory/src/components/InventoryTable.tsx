import type { TableProps } from 'antd';
import { Table } from 'antd';

export function InventoryTable<T extends object>(props: TableProps<T>) {
  return <Table<T> sticky={{ offsetHeader: 0 }} size="middle" {...props} />;
}