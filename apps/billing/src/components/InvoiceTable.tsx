import { t } from '../i18n';
import { Table, theme } from 'antd';
import { Link } from '@flutics/sdk';
import { openRecordTab } from '../flutics-ui';
import { InvoiceStatusChip } from './InvoiceStatusChip';
import { Pill, tabular } from './ui';
import { formatMinor } from '../utils/formatMoney';
import { formatDateShort } from '../utils/labels';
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
  order_cancelled_at?: string | null;
  overdue_minor?: number | string | null;
  credited_minor?: number | string | null;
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
      locale={{ emptyText: t('No invoice.') }}
      columns={[
        {
          title: t('Number'),
          dataIndex: 'number',
          render: (n: string, r) => (
            <Link to={`/faturas/${r.id}`} style={{ fontWeight: 600, color: token.colorPrimary }}>
              {n}
            </Link>
          ),
        },
        ...(showClient ? [{ title: t('Customer'), dataIndex: 'client_name' }] : []),
        {
          title: t('Order'),
          key: 'order',
          render: (_, r) =>
            r.sales_order_number && r.sales_order_id ? (
              <Typography.Link onClick={() => openRecordTab('sales', 'order', r.sales_order_id!)}>{r.sales_order_number}</Typography.Link>
            ) : (
              (r.sales_order_number ?? '—')
            ),
        },
        { title: 'Status', dataIndex: 'status', render: (s: string, r) => (
            <>
              <InvoiceStatusChip status={s} />
              {Number(r.overdue_minor) > 0 && (
                <>
                  {' '}
                  <Pill tone="danger">{t('Overdue · {{amount}}', { amount: formatMinor(Number(r.overdue_minor), r.currency) })}</Pill>
                </>
              )}
              {Number(r.credited_minor) > 0 && (
                <>
                  {' '}
                  <Pill tone="neutral">{t('Credit')}</Pill>
                </>
              )}
              {r.order_cancelled_at && s !== 'void' && (
                <>
                  {' '}
                  <Pill tone="warning">{t('Order cancelled')}</Pill>
                </>
              )}
            </>
          ),
        },
        { title: t('Issued'), dataIndex: 'issued_at', render: (d: string | null) => formatDateShort(d) },
        { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
      ]}
    />
  );
}
