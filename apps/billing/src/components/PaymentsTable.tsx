import { useState } from 'react';
import { Button, Form, Input, Modal, Table } from 'antd';
import { Link, toast } from '@flutics/sdk';
import { friendlyError, useRun } from '../flutics-ui';
import { EmptyState, tabular } from './ui';
import { formatMinor } from '../utils/formatMoney';
import { syncOrderPayment } from '../utils/orderPayments';
import { formatDatePt, paymentMethodLabel } from '../utils/labels';

export type PayRow = { id: string; invoice_id: string; invoice_number: string; client_name: string; amount_minor: number; currency: string; method: string; paid_at: string };

/** Posted payments with the option to reverse one, keeping the reason on record. */
export function PaymentsTable({ rows, loading, showInvoice }: { rows: PayRow[]; loading: boolean; showInvoice?: boolean }) {
  const [reversing, setReversing] = useState<PayRow | null>(null);
  const [form] = Form.useForm<{ reason: string }>();
  const { run, busy } = useRun();
  const close = () => {
    setReversing(null);
    form.resetFields();
  };
  if (!rows.length && !loading) return <EmptyState title="Nenhum pagamento" description="Registre um pagamento na tela da fatura." />;
  return (
    <>
      <Table<PayRow>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
        scroll={{ x: showInvoice ? 720 : 480 }}
        columns={[
          ...(showInvoice
            ? [
                { title: 'Fatura', dataIndex: 'invoice_number', render: (n: string, r: PayRow) => <Link to={`/faturas/${r.invoice_id}`}>{n}</Link> },
                { title: 'Cliente', dataIndex: 'client_name' },
              ]
            : []),
          { title: 'Data', dataIndex: 'paid_at', render: (d: string) => formatDatePt(d) },
          { title: 'Método', dataIndex: 'method', render: paymentMethodLabel },
          { title: 'Valor', dataIndex: 'amount_minor', align: 'right' as const, render: (v: number, r: PayRow) => <b style={tabular}>{formatMinor(v, r.currency)}</b> },
          {
            title: '',
            key: 'actions',
            align: 'right' as const,
            width: 100,
            render: (_: unknown, r: PayRow) => (
              <Button size="small" onClick={() => setReversing(r)}>
                Estornar
              </Button>
            ),
          },
        ]}
      />
      <Modal
        open={!!reversing}
        title={reversing ? `Estornar ${formatMinor(reversing.amount_minor, reversing.currency)}?` : ''}
        okText="Estornar pagamento"
        okButtonProps={{ danger: true }}
        cancelText="Voltar"
        confirmLoading={busy === 'reverse_payment'}
        onCancel={close}
        onOk={async () => {
          const { reason } = await form.validateFields();
          const target = reversing!;
          const ok = await run('reverse_payment', { payment_id: target.id, reason: reason.trim() }, 'Pagamento estornado');
          if (!ok) return;
          close();
          // The reversal is done; a failed push is retried by the next sync, so it must not keep the dialog open.
          await syncOrderPayment(target.invoice_id).catch((e) => toast(`Estorno feito, mas Vendas não foi avisada: ${friendlyError(e)}`, 'error'));
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="reason" label="Motivo" rules={[{ required: true, whitespace: true, message: 'Informe o motivo' }]}>
            <Input maxLength={400} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
