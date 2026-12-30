import { t } from '../i18n';
import { useState } from 'react';
import { Button, Form, Input, Modal, theme } from 'antd';
import { Link } from '@flutics/sdk';
import { ResponsiveTable, useRun } from '../flutics-ui';
import { EmptyState, RowCard, tabular } from './ui';
import { paymentMethodLabel } from '../utils/labels';
import { formatMinor } from '../utils/formatMoney';
import { formatDateShort } from '../utils/labels';

export type PayRow = { id: string; invoice_id: string; invoice_number: string; client_name: string; amount_minor: number; currency: string; method: string; paid_at: string };

/** Posted payments with the option to reverse one, keeping the reason on record. */
export function PaymentsTable({ rows, loading, showInvoice }: { rows: PayRow[]; loading: boolean; showInvoice?: boolean }) {
  const { token } = theme.useToken();
  const [reversing, setReversing] = useState<PayRow | null>(null);
  const [form] = Form.useForm<{ reason: string }>();
  const { run, busy } = useRun();
  const close = () => {
    setReversing(null);
    form.resetFields();
  };
  if (!rows.length && !loading) return <EmptyState title={t('No payments')} description={t('Record a payment on the invoice screen.')} />;
  return (
    <>
      <ResponsiveTable<PayRow>
        rowKey="id"
        loading={loading}
        dataSource={rows}
        pagination={rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
        scroll={{ x: showInvoice ? 720 : 480 }}
        mobileCard={(r) => (
          <RowCard>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{showInvoice ? r.invoice_number : formatMinor(r.amount_minor, r.currency)}</span>
              <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{paymentMethodLabel(r.method)}</span>
            </div>
            {showInvoice && <div style={{ fontSize: 13, color: token.colorTextSecondary, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.client_name}</div>}
            <div style={{ marginTop: 8, fontSize: 13, display: 'flex', justifyContent: 'space-between', gap: 8, whiteSpace: 'nowrap' }}>
              <span style={{ color: token.colorTextSecondary }}>{formatDateShort(r.paid_at)}</span>
              <b style={tabular}>{formatMinor(r.amount_minor, r.currency)}</b>
            </div>
          </RowCard>
        )}
        columns={[
          ...(showInvoice
            ? [
                { title: t('Invoice'), dataIndex: 'invoice_number', render: (n: string, r: PayRow) => <Link to={`/faturas/${r.invoice_id}`}>{n}</Link> },
                { title: t('Customer'), dataIndex: 'client_name' },
              ]
            : []),
          { title: t('Date'), dataIndex: 'paid_at', render: (d: string) => formatDateShort(d) },
          { title: t('Method'), dataIndex: 'method', render: paymentMethodLabel },
          { title: t('Amount'), dataIndex: 'amount_minor', align: 'right' as const, render: (v: number, r: PayRow) => <b style={tabular}>{formatMinor(v, r.currency)}</b> },
          {
            title: '',
            key: 'actions',
            align: 'right' as const,
            width: 100,
            render: (_: unknown, r: PayRow) => (
              <Button size="small" onClick={() => setReversing(r)}>
                {t('Reverse')}
              </Button>
            ),
          },
        ]}
      />
      <Modal
        open={!!reversing}
        title={reversing ? t('Reverse {{amount}}?', { amount: formatMinor(reversing.amount_minor, reversing.currency) }) : ''}
        okText={t('Reverse payment')}
        okButtonProps={{ danger: true }}
        cancelText={t('Back')}
        confirmLoading={busy === 'reverse_payment'}
        onCancel={close}
        onOk={async () => {
          const { reason } = await form.validateFields();
          const ok = await run('reverse_payment', { payment_id: reversing!.id, reason: reason.trim() }, t('Payment reversed'));
          if (!ok) return;
          close();
        }}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="reason" label={t('Reason')} rules={[{ required: true, whitespace: true, message: t('State the reason') }]}>
            <Input maxLength={400} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
