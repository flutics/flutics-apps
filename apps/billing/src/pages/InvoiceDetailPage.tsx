import { Button, Descriptions, Space, Table, Typography, theme } from 'antd';
import { Link, useAction, useQuery } from '@flutics/sdk';
import { InstallmentStatusChip, InvoiceStatusChip } from '../components/InvoiceStatusChip';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type Inv = {
  id: string;
  number: string;
  status: string;
  currency: string;
  total_minor: number;
  issued_at: string | null;
  client_name: string;
  client_country: string;
  sales_order_id: string | null;
  sales_order_number: string | null;
  pix_copy_paste: string | null;
  boleto_linha_digitavel: string | null;
};

type Line = {
  id: string;
  line_no: number;
  product_code: string | null;
  description: string | null;
  qty: number;
  unit_price_minor: number;
  line_total_minor: number;
  sales_order_line_id: string | null;
  sales_order_id: string | null;
};

type Inst = { id: string; seq: number; due_date: string; amount_minor: number; status: string };

export function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const { token } = theme.useToken();
  const settings = useQuery<{ locale: string; country: string }>('get_settings');
  const detail = useQuery<Inv>('invoice_detail', { invoice_id: invoiceId });
  const lines = useQuery<Line>('invoice_lines_list', { invoice_id: invoiceId });
  const installments = useQuery<Inst>('installments_list', { invoice_id: invoiceId });
  const voidInvoice = useAction('void_invoice');

  const inv = detail.rows[0];
  const locale = settings.rows[0]?.locale ?? 'pt-BR';
  const country = inv?.client_country ?? settings.rows[0]?.country ?? 'BR';
  const showBrPayment = country === 'BR';

  if (detail.loading && !inv) return <PageSkeleton rows={6} />;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title={inv?.number ?? 'Fatura'}
        extra={
          inv && inv.status !== 'void' ? (
            <Button danger loading={voidInvoice.loading} onClick={() => voidInvoice.run({ invoice_id: inv.id }).then(() => detail.refetch())}>
              Anular fatura
            </Button>
          ) : null
        }
      />
      {inv && (
        <>
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label="Cliente">{inv.client_name}</Descriptions.Item>
            <Descriptions.Item label="Status">
              <InvoiceStatusChip status={inv.status} />
            </Descriptions.Item>
            <Descriptions.Item label="Emitida">{formatDatePt(inv.issued_at, locale)}</Descriptions.Item>
            <Descriptions.Item label="Total" style={tabularNums}>
              {formatMinor(inv.total_minor, inv.currency, locale)}
            </Descriptions.Item>
            {inv.sales_order_number && (
              <Descriptions.Item label="Pedido" span={2}>
                {inv.sales_order_id ? (
                  <Typography.Link href={`/sales#/pedidos/${inv.sales_order_id}`}>{inv.sales_order_number}</Typography.Link>
                ) : (
                  inv.sales_order_number
                )}
              </Descriptions.Item>
            )}
            {showBrPayment && inv.pix_copy_paste && (
              <Descriptions.Item label="Pix copia e cola" span={2}>
                <Typography.Text copyable code style={{ fontSize: 12 }}>
                  {inv.pix_copy_paste}
                </Typography.Text>
              </Descriptions.Item>
            )}
            {showBrPayment && inv.boleto_linha_digitavel && (
              <Descriptions.Item label="Boleto" span={2}>
                <Typography.Text copyable style={{ fontSize: 12 }}>
                  {inv.boleto_linha_digitavel}
                </Typography.Text>
              </Descriptions.Item>
            )}
          </Descriptions>

          <Typography.Title level={5} style={{ marginTop: token.marginMD }}>
            Itens
          </Typography.Title>
          <Table<Line>
            sticky
            pagination={false}
            dataSource={lines.rows}
            rowKey="id"
            columns={[
              { title: '#', dataIndex: 'line_no', width: 48 },
              {
                title: 'Produto',
                render: (_, r) =>
                  r.sales_order_id && r.sales_order_line_id ? (
                    <Link to={`/pedidos/${r.sales_order_id}/itens/${r.sales_order_line_id}`}>
                      {r.product_code ?? 'Linha'}
                    </Link>
                  ) : (
                    r.product_code ?? '—'
                  ),
              },
              { title: 'Descrição', dataIndex: 'description' },
              {
                title: 'Qtd',
                dataIndex: 'qty',
                align: 'right',
                onCell: () => ({ style: tabularNums }),
              },
              {
                title: 'Unit.',
                dataIndex: 'unit_price_minor',
                align: 'right',
                onCell: () => ({ style: tabularNums }),
                render: (v: number) => formatMinor(v, inv.currency, locale),
              },
              {
                title: 'Total',
                dataIndex: 'line_total_minor',
                align: 'right',
                onCell: () => ({ style: tabularNums }),
                render: (v: number) => formatMinor(v, inv.currency, locale),
              },
            ]}
          />

          <Typography.Title level={5}>Parcelas</Typography.Title>
          <Table<Inst>
            sticky
            pagination={false}
            dataSource={installments.rows}
            rowKey="id"
            columns={[
              { title: 'Parcela', dataIndex: 'seq' },
              { title: 'Vencimento', dataIndex: 'due_date', render: (d: string) => formatDatePt(d, locale) },
              { title: 'Status', dataIndex: 'status', render: (s: string) => <InstallmentStatusChip status={s} /> },
              {
                title: 'Valor',
                dataIndex: 'amount_minor',
                align: 'right',
                onCell: () => ({ style: tabularNums }),
                render: (v: number) => formatMinor(v, inv.currency, locale),
              },
            ]}
          />
        </>
      )}
    </Space>
  );
}