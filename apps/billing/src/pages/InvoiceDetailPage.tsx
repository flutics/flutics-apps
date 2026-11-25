import { useMemo, useState } from 'react';
import { Button, Card, Descriptions, Form, InputNumber, Modal, Popconfirm, Select, Space, Table, Typography } from 'antd';
import { DollarOutlined } from '@ant-design/icons';
import { toast, useAction, useQuery } from '@flutics/sdk';
import { InstallmentStatusChip, InvoiceStatusChip } from '../components/InvoiceStatusChip';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import { salesOrderHref, salesOrderLineHref } from '../utils/salesLinks';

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
  const mobile = useBreakpoint(767);
  const [payOpen, setPayOpen] = useState(false);
  const [form] = Form.useForm<{ installment_id?: string; amount_minor: number; method: string }>();
  const settings = useQuery<{ locale: string; country: string }>('get_settings');
  const detail = useQuery<Inv>('invoice_detail', { invoice_id: invoiceId });
  const lines = useQuery<Line>('invoice_lines_list', { invoice_id: invoiceId });
  const installments = useQuery<Inst>('installments_list', { invoice_id: invoiceId });
  const voidInvoice = useAction('void_invoice');
  const recordPayment = useAction('record_payment');

  const inv = detail.rows[0];
  const locale = settings.rows[0]?.locale ?? 'pt-BR';
  const country = inv?.client_country ?? settings.rows[0]?.country ?? 'BR';
  const showBrPayment = country === 'BR';

  const openInstallments = useMemo(
    () => installments.rows.filter((i) => i.status !== 'paid'),
    [installments.rows],
  );

  const tableScroll = mobile ? { x: 720 } : undefined;

  if (detail.loading && !inv) return <PageSkeleton rows={6} />;

  const submitPayment = async () => {
    const v = await form.validateFields();
    await recordPayment.run({
      invoice_id: invoiceId,
      installment_id: v.installment_id,
      amount_minor: v.amount_minor,
      method: v.method,
    });
    toast('Pagamento registrado', 'success');
    setPayOpen(false);
    form.resetFields();
    await Promise.all([detail.refetch(), installments.refetch()]);
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title={
          inv ? (
            <Space direction="vertical" size={0}>
              <Space wrap align="center">
                <span>{inv.number}</span>
                <InvoiceStatusChip status={inv.status} />
              </Space>
              <Typography.Text type="secondary">{inv.client_name}</Typography.Text>
            </Space>
          ) : (
            'Fatura'
          )
        }
        extra={
          inv && inv.status !== 'void' ? (
            <Space wrap>
              <Button type="primary" icon={<DollarOutlined />} onClick={() => setPayOpen(true)}>
                Registrar pagamento
              </Button>
              <Popconfirm
                title="Anular esta fatura?"
                description="Libera quantidades faturadas no pedido vinculado."
                onConfirm={() => voidInvoice.run({ invoice_id: inv.id }).then(() => detail.refetch())}
              >
                <Button danger loading={voidInvoice.loading}>
                  Anular fatura
                </Button>
              </Popconfirm>
            </Space>
          ) : null
        }
      />

      {inv && (
        <>
          <Card size="small" title={inv.client_name}>
            <Descriptions bordered size="small" column={mobile ? 1 : 2}>
              <Descriptions.Item label="Emitida">{formatDatePt(inv.issued_at, locale)}</Descriptions.Item>
              <Descriptions.Item label="Total" style={tabularNums}>
                {formatMinor(inv.total_minor, inv.currency, locale)}
              </Descriptions.Item>
              {inv.sales_order_number && (
                <Descriptions.Item label="Pedido" span={mobile ? 1 : 2}>
                  {inv.sales_order_id ? (
                    <Typography.Link href={salesOrderHref(inv.sales_order_id)}>{inv.sales_order_number}</Typography.Link>
                  ) : (
                    inv.sales_order_number
                  )}
                </Descriptions.Item>
              )}
              {showBrPayment && inv.pix_copy_paste && (
                <Descriptions.Item label="Pix copia e cola" span={mobile ? 1 : 2}>
                  <Typography.Text copyable code style={{ fontSize: 12, wordBreak: 'break-all' }}>
                    {inv.pix_copy_paste}
                  </Typography.Text>
                </Descriptions.Item>
              )}
              {showBrPayment && inv.boleto_linha_digitavel && (
                <Descriptions.Item label="Boleto" span={mobile ? 1 : 2}>
                  <Typography.Text copyable style={{ fontSize: 12 }}>
                    {inv.boleto_linha_digitavel}
                  </Typography.Text>
                </Descriptions.Item>
              )}
            </Descriptions>
          </Card>

          <Card size="small" title="Itens">
            <Table<Line>
              sticky
              scroll={tableScroll}
              pagination={false}
              dataSource={lines.rows}
              rowKey="id"
              columns={[
                { title: '#', dataIndex: 'line_no', width: 48 },
                {
                  title: 'Produto',
                  render: (_, r) =>
                    r.sales_order_id && r.sales_order_line_id ? (
                      <Typography.Link href={salesOrderLineHref(r.sales_order_id, r.sales_order_line_id)}>
                        {r.product_code ?? 'Linha'}
                      </Typography.Link>
                    ) : (
                      r.product_code ?? '—'
                    ),
                },
                { title: 'Descrição', dataIndex: 'description', ellipsis: true },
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
          </Card>

          <Card size="small" title="Parcelas">
            <Table<Inst>
              sticky
              scroll={tableScroll}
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
          </Card>
        </>
      )}

      <Modal
        title="Registrar pagamento"
        open={payOpen}
        onCancel={() => setPayOpen(false)}
        onOk={submitPayment}
        confirmLoading={recordPayment.loading}
        destroyOnClose
      >
        <Form
          form={form}
          layout="vertical"
          initialValues={{ method: 'pix', amount_minor: openInstallments[0]?.amount_minor }}
        >
          <Form.Item name="installment_id" label="Parcela">
            <Select
              allowClear
              placeholder="Todas ou uma parcela"
              options={openInstallments.map((i) => ({
                value: i.id,
                label: `${i.seq} · ${formatMinor(i.amount_minor, inv?.currency ?? 'BRL', locale)}`,
              }))}
            />
          </Form.Item>
          <Form.Item
            name="amount_minor"
            label="Valor"
            rules={[{ required: true, message: 'Informe o valor' }]}
            extra={openInstallments[0] ? formatMinor(openInstallments[0].amount_minor, inv?.currency ?? 'BRL', locale) : undefined}
          >
            <InputNumber style={{ width: '100%' }} min={1} step={100} addonAfter={inv?.currency ?? 'BRL'} />
          </Form.Item>
          <Form.Item name="method" label="Método" rules={[{ required: true }]}>
            <Select
              options={[
                { value: 'pix', label: 'Pix' },
                { value: 'boleto', label: 'Boleto' },
                { value: 'transfer', label: 'Transferência' },
                { value: 'card', label: 'Cartão' },
              ]}
            />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}