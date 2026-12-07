import { useMemo, useState } from 'react';
import { Button, Form, Input, InputNumber, Select, Table } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { toast } from '@flutics/sdk';
import { FormDrawer } from '../flutics-ui';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import { DEMO_CREDITS, DEMO_INVOICES, openBalance, type DemoCredit } from '../demo/erp';

export function CreditNotesPage() {
  const [credits, setCredits] = useState(DEMO_CREDITS);
  const [creating, setCreating] = useState(false);
  const invoice = (id: string) => DEMO_INVOICES.find((i) => i.id === id)!;
  const total = credits.reduce((s, c) => s + c.amount_minor, 0);
  const openTotal = useMemo(() => DEMO_INVOICES.reduce((s, i) => s + Math.max(0, openBalance(i, credits)), 0), [credits]);

  return (
    <>
      <PageHeader title="Notas de crédito" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Nova nota de crédito</Button>} />
      <MetricStrip
        items={[
          { label: 'Notas emitidas', value: String(credits.length) },
          { label: 'Total creditado', value: formatMinor(total) },
          { label: 'Saldo em aberto das faturas', value: formatMinor(openTotal) },
        ]}
      />
      <Panel padded={false} style={{ overflow: 'hidden', marginTop: 16 }}>
        <Table<DemoCredit>
          size="middle"
          pagination={false}
          dataSource={credits}
          rowKey="id"
          scroll={{ x: 820 }}
          locale={{ emptyText: <EmptyState title="Nenhuma nota de crédito" description="As notas emitidas aparecem aqui." /> }}
          columns={[
            { title: 'Nota', dataIndex: 'number' },
            { title: 'Fatura', key: 'inv', render: (_: unknown, r) => <><div>{invoice(r.invoice_id).number}</div><div style={{ fontSize: 12, opacity: 0.65 }}>{invoice(r.invoice_id).client}</div></> },
            { title: 'Emissão', dataIndex: 'issued_on', render: (d: string) => formatDatePt(d) },
            { title: 'Motivo', dataIndex: 'reason' },
            { title: 'Crédito', dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            {
              title: 'Saldo da fatura',
              key: 'bal',
              align: 'right',
              onCell: () => ({ style: tabularNums }),
              render: (_: unknown, r) => {
                const inv = invoice(r.invoice_id);
                const after = openBalance(inv, credits);
                return <>{after < 0 ? `A devolver ${formatMinor(-after)}` : formatMinor(after)}<div style={{ fontSize: 12, opacity: 0.65 }}>antes {formatMinor(inv.total_minor - inv.paid_minor)}</div></>;
              },
            },
          ]}
        />
      </Panel>
      <NewCreditDrawer open={creating} onClose={() => setCreating(false)} credits={credits} onCreate={(c) => setCredits((cs) => [c, ...cs])} />
    </>
  );
}

function NewCreditDrawer({ open, onClose, credits, onCreate }: { open: boolean; onClose: () => void; credits: DemoCredit[]; onCreate: (c: DemoCredit) => void }) {
  const [form] = Form.useForm<{ invoice_id: string; amount: number; reason: string }>();
  const invoiceId = Form.useWatch('invoice_id', form);
  const amount = Form.useWatch('amount', form);
  const inv = DEMO_INVOICES.find((i) => i.id === invoiceId);
  const balance = inv ? openBalance(inv, credits) : null;
  const after = balance != null ? balance - Math.round((amount ?? 0) * 100) : null;
  const invoiceOptions = DEMO_INVOICES.map((i) => ({ value: i.id, label: `${i.number} · ${i.client}` }));

  return (
    <FormDrawer<{ invoice_id: string; amount: number; reason: string }>
      open={open}
      onClose={() => { form.resetFields(); onClose(); }}
      title="Nova nota de crédito"
      submitLabel="Emitir nota"
      form={form}
      onSubmit={async (v) => {
        onCreate({ id: `c${credits.length + 1}`, number: `NC-26-${String(credits.length + 1).padStart(4, '0')}`, invoice_id: v.invoice_id, issued_on: new Date().toISOString().slice(0, 10), amount_minor: Math.round(v.amount * 100), reason: v.reason });
        form.resetFields();
        toast('Nota emitida');
      }}
    >
      <Form.Item name="invoice_id" label="Fatura" rules={[{ required: true, message: 'Escolha a fatura' }]}>
        <Select options={invoiceOptions} showSearch optionFilterProp="label" />
      </Form.Item>
      <Form.Item
        name="amount"
        label="Valor do crédito"
        rules={[{ required: true, type: 'number', min: 0.01, message: 'Informe o valor' }, { type: 'number', max: inv ? (inv.total_minor - inv.paid_minor) / 100 : undefined, message: 'Maior que o valor da fatura' }]}
      >
        <InputNumber prefix="R$" min={0} step={10} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="reason" label="Motivo" rules={[{ required: true, whitespace: true, message: 'Informe o motivo' }]}>
        <Input maxLength={200} />
      </Form.Item>
      {inv && (
        <Panel style={{ ...tabularNums }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Saldo em aberto</span><span>{formatMinor(balance)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}><span>{after != null && after < 0 ? 'A devolver' : 'Após o crédito'}</span><span>{formatMinor(after != null && after < 0 ? -after : after)}</span></div>
        </Panel>
      )}
    </FormDrawer>
  );
}
