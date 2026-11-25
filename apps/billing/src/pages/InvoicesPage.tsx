import { useMemo, useState } from 'react';
import { Button, Input, Select, Space, Table, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { salesOrderHref } from '../utils/salesLinks';
import { EmptyState } from '../components/EmptyState';
import { InvoiceStatusChip } from '../components/InvoiceStatusChip';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type InvoiceRow = {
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

export function InvoicesPage() {
  const [status, setStatus] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const settings = useQuery<{ locale: string }>('get_settings');
  const list = useQuery<InvoiceRow>('invoices_list', { status, q: q || undefined, limit: 100 });
  const locale = settings.rows[0]?.locale ?? 'pt-BR';

  const filtered = useMemo(() => list.rows, [list.rows]);

  if (list.loading && !list.rows.length) return <PageSkeleton rows={8} />;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Faturas"
        extra={
          <Link to="/importar">
            <Button type="primary" icon={<PlusOutlined />}>
              Gerar do pedido
            </Button>
          </Link>
        }
      />
      <Space wrap>
        <Input.Search allowClear placeholder="Buscar número ou cliente" onSearch={setQ} style={{ width: 280 }} />
        <Select
          allowClear
          placeholder="Status"
          style={{ width: 160 }}
          onChange={setStatus}
          options={[
            { value: 'issued', label: 'Emitida' },
            { value: 'partial', label: 'Parcial' },
            { value: 'paid', label: 'Paga' },
            { value: 'void', label: 'Anulada' },
          ]}
        />
      </Space>
      <Table<InvoiceRow>
        sticky
        dataSource={filtered}
        rowKey="id"
        locale={{ emptyText: <EmptyState title="Nenhuma fatura" description="Gere faturas a partir de pedidos ou manualmente." /> }}
        columns={[
          {
            title: 'Número',
            dataIndex: 'number',
            render: (n: string, r) => <Link to={`/faturas/${r.id}`}>{n}</Link>,
          },
          { title: 'Cliente', dataIndex: 'client_name' },
          {
            title: 'Pedido',
            render: (_, r) =>
              r.sales_order_number && r.sales_order_id ? (
                <Typography.Link href={salesOrderHref(r.sales_order_id)}>{r.sales_order_number}</Typography.Link>
              ) : (
                (r.sales_order_number ?? '—')
              ),
          },
          { title: 'Status', dataIndex: 'status', render: (s: string) => <InvoiceStatusChip status={s} /> },
          {
            title: 'Emitida',
            dataIndex: 'issued_at',
            render: (d: string | null) => formatDatePt(d, locale),
          },
          {
            title: 'Total',
            dataIndex: 'total_minor',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
            render: (v: number, r) => formatMinor(v, r.currency, locale),
          },
        ]}
      />
    </Space>
  );
}