import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, DatePicker, Form, Input, InputNumber, Popconfirm, Select, Table } from 'antd';
import { PlusOutlined, PrinterOutlined } from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { action, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, friendlyError, notifyChanged, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import { CreditNotePrintModal } from '../components/CreditNotePrintModal';
import type { DocCompany } from '../utils/invoiceDocument';

type Credit = {
  id: string; number: string; status: 'issued' | 'void'; reason: string; amount_minor: number; issued_on: string | null;
  invoice_number: string; currency: string; invoice_issued_at: string | null; sales_order_number: string | null;
  client_name: string; tax_id: string | null; tax_id_type: string | null; client_email: string | null; client_phone: string | null;
  total_minor: number; settled_minor: number;
};
export type InvoiceOpt = { id: string; number: string; client_name: string; total_minor: number; settled_minor: number; credited_minor: number };
// The server validates the date in America/Sao_Paulo; use the same calendar day here.
const saoPauloToday = () => dayjs(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date()));
type FormValues = { invoice_id: string; amount: number; reason: string; issued_on: Dayjs };

export function CreditNotesPage() {
  const result = useQuery<Credit>('credit_notes_list');
  const settings = useQuery<DocCompany>('get_settings');
  useRefetchOnChange(result);
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [printNote, setPrintNote] = useState<Credit | null>(null);
  const company = settings.rows[0] ?? {};
  const credits = useMemo(() => result.rows.map((c) => ({ ...c, amount_minor: Number(c.amount_minor), total_minor: Number(c.total_minor), settled_minor: Number(c.settled_minor) })), [result.rows]);
  const issued = credits.filter((c) => c.status === 'issued');

  const voidNote = async (id: string) => {
    if (busy) return;
    setBusy(id);
    try { await action('void_credit_note', { id }); toast('Nota anulada'); } catch (e) { toast(friendlyError(e), 'error'); } finally { setBusy(null); notifyChanged(); }
  };

  const fallback = queryFallback(result, 'Notas de crédito');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title="Notas de crédito" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Nova nota de crédito</Button>} />
      <MetricStrip
        items={[
          { label: 'Notas emitidas', value: String(issued.length) },
          { label: 'Total creditado', value: formatMinor(issued.reduce((s, c) => s + c.amount_minor, 0)) },
        ]}
      />
      <Panel padded={false} style={{ overflow: 'hidden', marginTop: 16 }}>
        <Table<Credit>
          size="middle"
          pagination={false}
          dataSource={credits}
          rowKey="id"
          scroll={{ x: 960 }}
          locale={{ emptyText: <EmptyState title="Nenhuma nota de crédito" description="As notas emitidas aparecem aqui." /> }}
          columns={[
            { title: 'Nota', dataIndex: 'number', render: (n: string, r) => <>{n}{r.status === 'void' && <> <Pill tone="neutral">Anulada</Pill></>}</> },
            { title: 'Fatura', key: 'inv', render: (_: unknown, r) => <><div>{r.invoice_number}</div><div style={{ fontSize: 12, opacity: 0.65 }}>{r.client_name}</div></> },
            { title: 'Emissão', dataIndex: 'issued_on', render: (d: string | null) => (d ? formatDatePt(String(d).slice(0, 10)) : '—') },
            { title: 'Motivo', dataIndex: 'reason' },
            { title: 'Crédito', dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            {
              title: 'Saldo da fatura',
              key: 'bal',
              align: 'right',
              onCell: () => ({ style: tabularNums }),
              render: (_: unknown, r) => {
                const bal = r.total_minor - r.settled_minor;
                return bal < 0 ? `A devolver ${formatMinor(-bal)}` : formatMinor(bal);
              },
            },
            {
              title: '',
              key: 'act',
              align: 'right',
              render: (_: unknown, r) => (
                <>
                  <Button
                    size="small"
                    icon={<PrinterOutlined />}
                    data-testid="credit-row-print"
                    onClick={() => setPrintNote(r)}
                    style={{ marginRight: 8 }}
                  >
                    Imprimir / PDF
                  </Button>
                  {r.status === 'issued' ? (
                    <Popconfirm title={`Anular ${r.number}?`} okText="Anular" cancelText="Voltar" onConfirm={() => voidNote(r.id)}>
                      <Button size="small" danger disabled={!!busy}>
                        Anular
                      </Button>
                    </Popconfirm>
                  ) : null}
                </>
              ),
            },
          ]}
        />
      </Panel>
      <NewCreditDrawer open={creating} onClose={() => setCreating(false)} />
      <CreditNotePrintModal
        note={
          printNote
            ? {
                ...printNote,
                currency: printNote.currency || 'BRL',
                invoice_total_minor: printNote.total_minor,
                invoice_settled_minor: printNote.settled_minor,
                client_tax_id: printNote.tax_id,
                client_tax_id_type: printNote.tax_id_type,
              }
            : null
        }
        company={company}
        onClose={() => setPrintNote(null)}
      />
    </>
  );
}

// `invoice` locks the drawer to one invoice (detail page); it is not read from the 200-row picker query, so old invoices work too.
export function NewCreditDrawer({ open, onClose, invoice }: { open: boolean; onClose: () => void; invoice?: InvoiceOpt }) {
  const invoices = useQuery<InvoiceOpt>('credit_note_invoices', {}, { enabled: open && !invoice });
  const [form] = Form.useForm<FormValues>();
  const ref = useRef<string>(crypto.randomUUID()); // one key per drawer session so a double submit issues one note
  const invoiceIdWatch = Form.useWatch('invoice_id', form);
  const amount = Form.useWatch('amount', form);
  const invoiceId = invoice?.id;
  const prefilled = useRef(false);
  const opts = useMemo(() => (invoice ? [invoice] : invoices.rows).map((i) => ({ ...i, total_minor: Number(i.total_minor), settled_minor: Number(i.settled_minor), credited_minor: Number(i.credited_minor) })), [invoices.rows, invoice]);
  const inv = opts.find((i) => i.id === invoiceIdWatch);
  const balance = inv ? inv.total_minor - inv.settled_minor : null;
  const after = balance != null ? balance - Math.round((amount ?? 0) * 100) : null;
  const maxCredit = inv ? (inv.total_minor - inv.credited_minor) / 100 : undefined;
  const locked = Boolean(invoiceId);

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({ issued_on: saoPauloToday(), ...(invoiceId ? { invoice_id: invoiceId } : {}) });
  }, [open, invoiceId, form]);

  useEffect(() => {
    if (!open) { prefilled.current = false; return; }
    if (!invoice || prefilled.current) return;
    prefilled.current = true; // once per open, so a refetch never overwrites what the user typed
    const remaining = (invoice.total_minor - invoice.credited_minor) / 100;
    if (remaining > 0) form.setFieldValue('amount', remaining);
  }, [open, invoice, form]);

  return (
    <FormDrawer<FormValues>
      open={open}
      onClose={() => { form.resetFields(); onClose(); }}
      title="Nova nota de crédito"
      submitLabel="Emitir nota"
      form={form}
      onSubmit={async (v) => {
        try {
          await action('issue_credit_note', {
            invoice_id: v.invoice_id,
            amount_minor: Math.round(v.amount * 100),
            reason: v.reason.trim(),
            client_ref: ref.current,
            issued_on: v.issued_on.format('YYYY-MM-DD'),
          });
        } finally {
          notifyChanged();
        }
        ref.current = crypto.randomUUID();
        form.resetFields();
        toast('Nota emitida');
      }}
    >
      <Form.Item name="invoice_id" label="Fatura" rules={[{ required: true, message: 'Escolha a fatura' }]}>
        <Select disabled={locked} loading={!locked && invoices.loading} options={opts.map((i) => ({ value: i.id, label: `${i.number} · ${i.client_name}` }))} showSearch optionFilterProp="label" />
      </Form.Item>
      <Form.Item name="issued_on" label="Data" rules={[{ required: true, message: 'Informe a data' }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} disabledDate={(d) => d.isAfter(saoPauloToday(), 'day')} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item
        name="amount"
        label="Valor do crédito"
        rules={[{ required: true, type: 'number', min: 0.01, message: 'Informe o valor' }, { type: 'number', max: maxCredit, message: 'Maior que o valor da fatura' }]}
      >
        <InputNumber prefix="R$" min={0} step={10} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="reason" label="Motivo" rules={[{ required: true, whitespace: true, message: 'Informe o motivo' }]}>
        <Input maxLength={400} />
      </Form.Item>
      {inv && balance != null && after != null && (
        <Panel style={{ ...tabularNums }}>
          <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Saldo em aberto</span><span>{formatMinor(balance)}</span></div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}><span>{after < 0 ? 'A devolver' : 'Após o crédito'}</span><span>{formatMinor(after < 0 ? -after : after)}</span></div>
        </Panel>
      )}
    </FormDrawer>
  );
}
