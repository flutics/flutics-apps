import { useState } from 'react';
import { Alert, Button, Popconfirm, Table, Typography } from 'antd';
import { DollarOutlined } from '@ant-design/icons';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { openApp, openRecordTab, queryFallback, useRefetchOnChange, useRun } from '../flutics-ui';
import { PaymentForm } from '../components/forms';
import { InstallmentStatusChip, InvoiceStatusChip } from '../components/InvoiceStatusChip';
import { PaymentsTable, type PayRow } from '../components/PaymentsTable';
import { EmptyState, Field, PageHeader, Panel, StatGrid, tabular } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type Inv = {
  id: string;
  number: string;
  status: string;
  currency: string;
  total_minor: number;
  issued_at: string | null;
  client_id: string;
  client_name: string;
  client_country: string;
  sales_order_id: string | null;
  sales_order_number: string | null;
  order_cancelled_at: string | null;
  pix_copy_paste: string | null;
  boleto_linha_digitavel: string | null;
};
type Line = { id: string; line_no: number; product_code: string | null; description: string | null; qty: number; unit_price_minor: number; line_total_minor: number; sales_order_line_id: string | null; sales_order_id: string | null };
type Inst = { id: string; seq: number; due_date: string; amount_minor: number; status: string };

export function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const detail = useQuery<Inv>('invoice_detail', { invoice_id: invoiceId });
  const lines = useQuery<Line>('invoice_lines_list', { invoice_id: invoiceId });
  const installments = useQuery<Inst>('installments_list', { invoice_id: invoiceId });
  const payments = useQuery<PayRow>('payments_list', { invoice_id: invoiceId, limit: 200 });
  useRefetchOnChange(detail, lines, installments, payments);
  const [paying, setPaying] = useState(false);
  const { run, busy } = useRun();
  const inv = detail.rows[0];

  const fallback = queryFallback(detail, 'Fatura');
  if (fallback) return fallback;
  if (!inv) return <EmptyState title="Fatura não encontrada" description="Ela pode ter sido removida." action={{ label: 'Ver faturas', onClick: () => navigateApp('/faturas') }} />;

  const paid = payments.rows.reduce((s, p) => s + Number(p.amount_minor), 0);
  const anyOpenInstallment = installments.rows.some((i) => i.status === 'open' || i.status === 'overdue');
  const balance = inv.order_cancelled_at && !anyOpenInstallment ? 0 : Math.max(0, Number(inv.total_minor) - paid);
  const open = ['issued', 'partial'].includes(inv.status) && anyOpenInstallment;
  const next = installments.rows.find((i) => i.status === 'open');
  // What is still missing to close the oldest open installment.
  const coveredBefore = installments.rows.filter((i) => i.status === 'paid').reduce((s, i) => s + Number(i.amount_minor), 0);
  const suggested = next ? Math.min(balance, Number(next.amount_minor) - Math.max(0, paid - coveredBefore)) : balance;
  const brazil = (inv.client_country ?? 'BR') === 'BR';
  const money = (v: number) => formatMinor(v, inv.currency);

  return (
    <>
      <PageHeader
        back={{ to: '/faturas', label: 'Faturas' }}
        title={inv.number}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <InvoiceStatusChip status={inv.status} />
            <Link to={`/clientes/${inv.client_id}`}>{inv.client_name}</Link>
          </span>
        }
        extra={
          inv.status !== 'void' && (
            <>
              <Popconfirm
                title="Anular esta fatura?"
                description={
                  inv.order_cancelled_at
                    ? 'O pedido foi cancelado e esta fatura ainda tem valores ou entrega. Ajuste por nota de crédito em vez de anular.'
                    : paid > 0
                      ? 'Estorne os pagamentos antes de anular.'
                      : 'As quantidades voltam a ficar disponíveis no pedido.'
                }
                okText="Anular fatura"
                cancelText="Voltar"
                okButtonProps={{ danger: true, disabled: paid > 0 || !!inv.order_cancelled_at }}
                onConfirm={() => run('void_invoice', { invoice_id: inv.id }, 'Fatura anulada')}
              >
                <Button danger loading={busy === 'void_invoice'}>
                  Anular fatura
                </Button>
              </Popconfirm>
              {open && (
                <Button type="primary" icon={<DollarOutlined />} onClick={() => setPaying(true)} disabled={payments.loading || !!payments.error}>
                  Registrar pagamento
                </Button>
              )}
            </>
          )
        }
      />
      {inv.order_cancelled_at && inv.status !== 'void' && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="Pedido cancelado"
          description={
            anyOpenInstallment
              ? 'O pedido foi cancelado e ainda há valores em aberto. Ajuste a fatura pela entrega parcial antes de cobrar.'
              : 'Esta fatura tem pagamentos e por isso não foi anulada. Estorne os pagamentos ou ajuste a nota de crédito.'
          }
        />
      )}
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel>
          <StatGrid min={150}>
            <Field label="Total">{money(inv.total_minor)}</Field>
            <Field label="Recebido">{payments.error ? '—' : money(paid)}</Field>
            <Field label="Saldo">{payments.error ? '—' : money(inv.status === 'void' ? 0 : balance)}</Field>
            <Field label="Emitida">{formatDatePt(inv.issued_at)}</Field>
            {inv.sales_order_number && (
              <Field label="Pedido">
                {inv.sales_order_id ? <Typography.Link onClick={() => openRecordTab('sales', 'order', inv.sales_order_id!)}>{inv.sales_order_number}</Typography.Link> : inv.sales_order_number}
              </Field>
            )}
          </StatGrid>
          {open && brazil && inv.pix_copy_paste && (
            <Field label="Pix copia e cola">
              <Typography.Text copyable code style={{ fontSize: 12, wordBreak: 'break-all' }}>
                {inv.pix_copy_paste}
              </Typography.Text>
            </Field>
          )}
          {open && brazil && inv.boleto_linha_digitavel && (
            <Field label="Linha digitável do boleto">
              <Typography.Text copyable style={{ fontSize: 12 }}>
                {inv.boleto_linha_digitavel}
              </Typography.Text>
            </Field>
          )}
        </Panel>
        <Panel title="Parcelas" padded={false} style={{ overflow: 'hidden' }}>
          <Table<Inst>
            rowKey="id"
            pagination={false}
            loading={installments.loading}
            dataSource={installments.rows}
            scroll={{ x: 480 }}
            columns={[
              { title: 'Parcela', dataIndex: 'seq' },
              { title: 'Vencimento', dataIndex: 'due_date', render: (d: string) => formatDatePt(d) },
              { title: 'Status', dataIndex: 'status', render: (s: string, r) => <InstallmentStatusChip status={s} dueDate={r.due_date} /> },
              { title: 'Valor', dataIndex: 'amount_minor', align: 'right', render: (v: number) => <span style={tabular}>{money(v)}</span> },
            ]}
          />
        </Panel>
        <Panel title="Itens" padded={false} style={{ overflow: 'hidden' }}>
          <Table<Line>
            rowKey="id"
            pagination={false}
            loading={lines.loading}
            dataSource={lines.rows}
            scroll={{ x: 640 }}
            columns={[
              { title: '#', dataIndex: 'line_no', width: 48 },
              {
                title: 'Produto',
                key: 'product',
                render: (_, r) =>
                  r.sales_order_id && r.sales_order_line_id ? (
                    <Typography.Link onClick={() => openApp('sales', `/pedidos/${r.sales_order_id}/itens/${r.sales_order_line_id}`)}>{r.product_code ?? 'Linha do pedido'}</Typography.Link>
                  ) : (
                    (r.product_code ?? '—')
                  ),
              },
              { title: 'Descrição', dataIndex: 'description', render: (v) => v ?? '—' },
              { title: 'Qtd', dataIndex: 'qty', align: 'right', render: (v) => <span style={tabular}>{Number(v).toLocaleString('pt-BR')}</span> },
              { title: 'Unitário', dataIndex: 'unit_price_minor', align: 'right', render: (v: number) => <span style={tabular}>{money(v)}</span> },
              { title: 'Total', dataIndex: 'line_total_minor', align: 'right', render: (v: number) => <b style={tabular}>{money(v)}</b> },
            ]}
          />
        </Panel>
        <Panel title="Pagamentos" padded={false} style={{ overflow: 'hidden' }}>
          <PaymentsTable rows={payments.rows} loading={payments.loading} />
        </Panel>
      </div>
      <PaymentForm open={paying} onClose={() => setPaying(false)} invoiceId={inv.id} currency={inv.currency} balance={balance} suggested={suggested} />
    </>
  );
}
