import { t } from '../i18n';
import { useState } from 'react';
import { Button, Form, Input, InputNumber, Popconfirm, Select, Space, Table, Typography } from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { action } from '@flutics/sdk';
import { FormDrawer, localizedList, notifyChanged, tabular, useOptions, useRun } from '../flutics-ui';
import { Panel } from './ui';

export type TermInstallment = { bp: number; days: number; from: 'confirm' | 'promised' };
export type PaymentTerm = { id: string; name: string; installments: TermInstallment[] };

const FROM_OPTIONS = localizedList([
  { value: 'confirm', label: 'of confirmation' },
  { value: 'promised', label: 'of promised delivery' },
]);

export const usePaymentTermOptions = (open: boolean) =>
  useOptions<PaymentTerm>('payment_terms_list', open ? {} : null, (t) => ({ value: t.id, label: t.name }));

/** Select bound to a payment term id; used by account, quote and order forms. */
export function PaymentTermSelect({ open, label = t('Payment term') }: { open: boolean; label?: string }) {
  const terms = usePaymentTermOptions(open);
  return (
    <Form.Item name="payment_term_id" label={label} normalize={(v) => v ?? null}>
      <Select allowClear showSearch optionFilterProp="label" loading={terms.loading} options={terms.options} />
    </Form.Item>
  );
}

const summary = (term: PaymentTerm) =>
  term.installments.map((i) => `${t('{{pct}}% in {{days}} d', { pct: i.bp / 100, days: i.days })}${i.from === 'promised' ? ` ${t('(delivery)')}` : ''}`).join(' · ');

type TermValues = { name: string; rows: { pct: number; days: number; from: 'confirm' | 'promised' }[] };

function PaymentTermForm({ open, onClose, record }: { open: boolean; onClose: () => void; record?: PaymentTerm }) {
  const [form] = Form.useForm<TermValues>();
  const rows = Form.useWatch('rows', form) ?? [];
  const sum = Math.round(rows.reduce((s, r) => s + Number(r?.pct || 0) * 100, 0));
  return (
    <FormDrawer<TermValues>
      form={form}
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title={record ? t('Edit payment term') : t('New payment term')}
      submitLabel={record ? t('Save changes') : t('Create payment term')}
      initialValues={
        record
          ? { name: record.name, rows: record.installments.map((i) => ({ pct: i.bp / 100, days: i.days, from: i.from })) }
          : { rows: [{ pct: 100, days: 0, from: 'confirm' }] }
      }
      onSubmit={async (v, id) => {
        if (sum !== 10000) throw new Error(t('The installments must add up to 100%.'));
        await action('save_payment_term', {
          id,
          name: v.name,
          installments: v.rows.map((r) => ({ bp: Math.round(r.pct * 100), days: r.days, from: r.from })),
        });
        notifyChanged();
      }}
    >
      <Form.Item name="name" label={t('Name')} rules={[{ required: true, whitespace: true, message: t('Enter the name') }]}>
        <Input maxLength={80} placeholder="30/60/90" />
      </Form.Item>
      <Form.List name="rows">
        {(fields, { add, remove }) => (
          <>
            {fields.map((f, i) => (
              <Space key={f.key} align="start" wrap style={{ display: 'flex' }}>
                <Form.Item name={[f.name, 'pct']} label={i === 0 ? '%' : undefined} rules={[{ required: true, message: '%' }]}>
                  <InputNumber min={0.01} max={100} step={5} precision={2} style={{ width: 96, ...tabular }} />
                </Form.Item>
                <Form.Item name={[f.name, 'days']} label={i === 0 ? t('days') : undefined} rules={[{ required: true, message: t('days') }]}>
                  <InputNumber min={0} max={3650} precision={0} style={{ width: 80, ...tabular }} />
                </Form.Item>
                <Form.Item name={[f.name, 'from']} label={i === 0 ? t('Counted') : undefined}>
                  <Select style={{ width: 190 }} options={FROM_OPTIONS} />
                </Form.Item>
                <Form.Item label={i === 0 ? ' ' : undefined}>
                  <Button aria-label={t('Remove installment')} icon={<DeleteOutlined />} disabled={fields.length === 1} onClick={() => remove(f.name)} />
                </Form.Item>
              </Space>
            ))}
            <Space style={{ width: '100%', justifyContent: 'space-between' }}>
              <Button icon={<PlusOutlined />} disabled={fields.length >= 24} onClick={() => add({ pct: 0, days: 0, from: 'confirm' })}>
                {t('Installment')}
              </Button>
              <Typography.Text type={sum === 10000 ? 'secondary' : 'danger'} style={tabular}>
                Soma {sum / 100}%
              </Typography.Text>
            </Space>
          </>
        )}
      </Form.List>
    </FormDrawer>
  );
}

export function PaymentTermsPanel() {
  const terms = useOptions<PaymentTerm>('payment_terms_list', {}, (t) => ({ value: t.id, label: t.name }));
  const [editing, setEditing] = useState<PaymentTerm | null>(null);
  const [creating, setCreating] = useState(false);
  const { run, busy } = useRun();
  return (
    <Panel
      title={t('Payment terms')}
      extra={
        <Button icon={<PlusOutlined />} onClick={() => setCreating(true)}>
          {t('New payment term')}
        </Button>
      }
    >
      <Table<PaymentTerm>
        rowKey="id"
        size="small"
        showHeader={false}
        pagination={false}
        loading={terms.loading}
        dataSource={terms.rows}
        locale={{ emptyText: t('No payment terms registered') }}
        scroll={{ x: 400 }}
        columns={[
          { dataIndex: 'name', render: (n: string, term) => <Button type="link" style={{ padding: 0 }} onClick={() => setEditing(term)}>{n}</Button> },
          { key: 'sum', render: (_, term) => <Typography.Text type="secondary">{summary(term)}</Typography.Text> },
          {
            key: 'del',
            align: 'right',
            render: (_, term) => (
              <Popconfirm
                title={t('Delete this payment term?')}
                description={t('Companies, quotes and draft orders that use it are left without a payment term.')}
                okText={t('Delete')}
                okButtonProps={{ danger: true }}
                cancelText={t('Back')}
                onConfirm={() => run('delete_payment_term', { term_id: term.id }, t('Payment term deleted'), term.id)}
              >
                <Button aria-label={t('Delete payment term')} danger type="text" icon={<DeleteOutlined />} loading={busy === term.id} />
              </Popconfirm>
            ),
          },
        ]}
      />
      <PaymentTermForm open={creating || !!editing} record={editing ?? undefined} onClose={() => { setCreating(false); setEditing(null); }} />
    </Panel>
  );
}
