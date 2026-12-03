import { Table, theme } from 'antd';
import { Link } from '@flutics/sdk';
import { openApp } from '../flutics-ui';
import { InvoiceStatusChip } from './InvoiceStatusChip';
import { tabular } from './ui';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import { Typography } from 'antd';

export type InvoiceRow = {
  id: string;
  number: string;
  status: string;
  currency: string;
  total_minor: number;
  issued_at: string | null;
  client_name: string;
  sales_order_id: string | null;
  sales_order_number: string | null;
};

export function InvoiceTable({ rows, loading, showClient = true }: { rows: InvoiceRow[]; loading: boolean; showClient?: boolean }) {
  const { token } = theme.useToken();
  return (
    <Table<InvoiceRow>
      rowKey="id"
      loading={loading}
      dataSource={rows}
      pagination={rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
      scroll={{ x: 720 }}
      locale={{ emptyText: 'Nenhuma fatura.' }}
      columns={[
        {
          title: 'Número',
          dataIndex: 'number',
          render: (n: string, r) => (
            <Link to={`/faturas/${r.id}`} style={{ fontWeight: 600, color: token.colorPrimary }}>
              {n}
            </Link>
          ),
        },
        ...(showClient ? [{ title: 'Cliente', dataIndex: 'client_name' }] : []),
        {
          title: 'Pedido',
          key: 'order',
          render: (_, r) =>
            r.sales_order_number && r.sales_order_id ? (
              <Typography.Link onClick={() => openApp('sales', `/pedidos/${r.sales_order_id}`)}>{r.sales_order_number}</Typography.Link>
            ) : (
              (r.sales_order_number ?? '—')
            ),
        },
        { title: 'Status', dataIndex: 'status', render: (s: string) => <InvoiceStatusChip status={s} /> },
        { title: 'Emitida', dataIndex: 'issued_at', render: (d: string | null) => formatDatePt(d) },
        { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
      ]}
    />
  );
}
