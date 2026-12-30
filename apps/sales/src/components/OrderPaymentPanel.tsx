import { t } from '../i18n';
import { useState } from 'react';
import { Button, Table } from 'antd';
import { action, useQuery } from '@flutics/sdk';
import { FormDrawer, notifyChanged, tabular, useRefetchOnChange } from '../flutics-ui';
import { GATE_LABEL, GateFields, type GateValues } from './GateFields';
import { Field, Pill, Panel, StatGrid } from './ui';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type Installment = { seq: number; amount_minor: number; due_date: string };
type PaymentRow = {
  term_name: string | null;
  schedule: Installment[];
  production_gate: string;
  production_gate_pct: number;
  shipping_gate: string;
  gate_overridden: boolean;
  production_open: boolean;
  shipping_open: boolean;
  paid_minor: number;
  payment_hold: boolean;
};

const gateText = (g: string, pct: number) => (g === 'percent' ? t('{{pct}}% paid', { pct }) : GATE_LABEL[g] ?? g);

export function OrderPaymentPanel({ orderId, currency, status }: { orderId: string; currency: string; status: string }) {
  const pay = useQuery<PaymentRow>('order_payment', { order_id: orderId });
  const canSet = useQuery<{ gate: boolean }>('can_set_gate');
  useRefetchOnChange(pay);
  const [editing, setEditing] = useState(false);
  const r = pay.rows[0];
  if (!r || (!r.schedule.length && status === 'draft')) return null;
  const live = ['confirmed', 'in_fulfillment'].includes(status);
  return (
    <Panel
      title={t('Payment')}
      extra={
        live && canSet.rows[0]?.gate ? (
          <Button onClick={() => setEditing(true)}>{t('Change release')}</Button>
        ) : undefined
      }
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <StatGrid min={150}>
          <Field label={t('Payment term')}>{r.term_name ?? '—'}</Field>
          <Field label={t('Paid')}>{formatMinor(Number(r.paid_minor), currency)}</Field>
          <Field label={t('Production')}>
            <Pill tone={r.production_open ? 'success' : 'warning'}>
              {r.production_open ? t('Released') : t('Awaiting payment')}
            </Pill>{' '}
            {gateText(r.production_gate, r.production_gate_pct)}
          </Field>
          <Field label={t('Shipping')}>
            <Pill tone={r.shipping_open ? 'success' : 'warning'}>
              {r.shipping_open ? t('Released') : t('Awaiting payment')}
            </Pill>{' '}
            {gateText(r.shipping_gate, 0)}
          </Field>
        </StatGrid>
        {r.schedule.length > 0 && (
          <Table<Installment>
            rowKey="seq"
            size="small"
            pagination={false}
            dataSource={r.schedule}
            scroll={{ x: 320 }}
            columns={[
              { title: t('Installment'), dataIndex: 'seq' },
              { title: t('Due date'), dataIndex: 'due_date', render: (d: string) => <span style={tabular}>{formatDatePt(d)}</span> },
              { title: t('Amount'), dataIndex: 'amount_minor', align: 'right', render: (v: number) => <span style={tabular}>{formatMinor(Number(v), currency)}</span> },
            ]}
          />
        )}
      </div>
      <FormDrawer<GateValues>
        open={editing}
        onClose={() => setEditing(false)}
        recordId={orderId}
        title={t('Release of this order')}
        submitLabel={t('Save')}
        initialValues={{
          production_gate: r.gate_overridden ? r.production_gate : '',
          production_gate_pct: r.production_gate_pct,
          shipping_gate: r.gate_overridden ? r.shipping_gate : '',
        }}
        onSubmit={async (v) => {
          await action('set_order_gate', { order_id: orderId, ...v, production_gate_pct: v.production_gate === 'percent' ? v.production_gate_pct : 0 });
          notifyChanged();
        }}
      >
        <GateFields allowEmpty />
      </FormDrawer>
    </Panel>
  );
}
