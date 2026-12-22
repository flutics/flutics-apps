import { useEffect, useMemo, useState } from 'react';
import { Button, DatePicker, Form, Input, Popconfirm, Segmented, Table, theme } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { CheckOutlined, CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { action, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, MoneyInput, friendlyError, notifyChanged, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';

type Bill = { id: string; supplier: string; document: string | null; category: string | null; due: string; issued_on?: string | null; amount_minor: number; paid_on: string | null; receipt_reversed?: boolean; po_number?: string | null };

type Filter = 'open' | 'late' | 'week' | 'paid';

const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

function situation(b: Bill, now: string): { label: string; tone: 'success' | 'danger' | 'warning' | 'neutral' } {
  if (b.paid_on) return { label: 'Paga', tone: 'success' };
  if (b.due < now) return { label: 'Vencida', tone: 'danger' };
  if (b.due === now) return { label: 'Vence hoje', tone: 'warning' };
  return { label: 'A vencer', tone: 'neutral' };
}

export function PayablesPage() {
  const { token } = theme.useToken();
  const result = useQuery<Bill>('bills_list');
  useRefetchOnChange(result);
  // Inventory cannot call Billing, so Billing opens the payables of new purchase receipts when the page opens.
  useEffect(() => {
    action('bill_receipts', {}).then(notifyChanged, (e) => /permiss/i.test(friendlyError(e)) || toast(friendlyError(e), 'error'));
  }, []);
  const bills = useMemo(() => result.rows.map((b) => ({ ...b, amount_minor: Number(b.amount_minor), due: String(b.due).slice(0, 10), paid_on: b.paid_on ? String(b.paid_on).slice(0, 10) : null })), [result.rows]);
  const [filter, setFilter] = useState<Filter>('open');
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<string | null>(null);
  const now = today();
  const weekEnd = addDays(now, 7);

  const open = bills.filter((b) => !b.paid_on);
  const late = open.filter((b) => b.due < now);
  const week = open.filter((b) => b.due >= now && b.due <= weekEnd);
  const sum = (rows: Bill[]) => rows.reduce((s, b) => s + b.amount_minor, 0);
  const paidRecent = bills.filter((b) => b.paid_on && b.paid_on >= addDays(now, -30));

  const rows = useMemo(() => {
    const pick = { open, late, week, paid: bills.filter((b) => b.paid_on) }[filter];
    return [...pick].sort((a, b) => a.due.localeCompare(b.due));
  }, [bills, filter, now]);

  const pay = async (id: string) => {
    if (paying) return;
    setPaying(id);
    try {
      await action('pay_bill', { id, paid_on: now });
      toast('Pagamento registrado');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setPaying(null);
      notifyChanged();
    }
  };

  const cancel = async (id: string) => {
    if (paying) return;
    setPaying(id);
    try {
      await action('void_bill', { id });
      toast('Conta cancelada');
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setPaying(null);
      notifyChanged();
    }
  };

  const fallback = queryFallback(result, 'Contas a pagar');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title="Contas a pagar" subtitle="Contas de fornecedores e despesas, por vencimento." extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Nova conta</Button>} />
      <NewBillDrawer open={creating} onClose={() => setCreating(false)} />
      <MetricStrip
        items={[
          { label: 'Total a pagar', value: formatMinor(sum(open)) },
          { label: 'Vencidas', value: formatMinor(sum(late)), emphasize: late.length ? 'danger' : 'default' },
          { label: 'Vencem em 7 dias', value: formatMinor(sum(week)), emphasize: week.length ? 'warning' : 'default' },
          { label: 'Pago em 30 dias', value: formatMinor(sum(paidRecent)), emphasize: 'success' },
        ]}
      />
      <div className="billing-hscroll" style={{ margin: '16px 0' }}>
        <Segmented
          aria-label="Filtrar contas"
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          options={[
            { value: 'open', label: `Em aberto · ${open.length}` },
            { value: 'late', label: `Vencidas · ${late.length}` },
            { value: 'week', label: `Esta semana · ${week.length}` },
            { value: 'paid', label: `Pagas · ${bills.length - open.length}` },
          ]}
        />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<Bill>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="id"
          scroll={{ x: 840 }}
          locale={{ emptyText: <EmptyState title="Nenhuma conta aqui" description="Contas lançadas aparecem neste filtro conforme o vencimento." /> }}
          columns={[
            { title: 'Fornecedor', dataIndex: 'supplier' },
            {
              title: 'Documento',
              dataIndex: 'document',
              render: (d: string | null, r) => (
                <>
                  <div>{d ?? '—'}</div>
                  {r.po_number && r.po_number !== d ? <div style={{ fontSize: 12, color: token.colorTextSecondary }}>Pedido de compra: {r.po_number}</div> : null}
                  {r.category ? <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{r.category}</div> : null}
                </>
              ),
            },
            { title: 'Emissão', dataIndex: 'issued_on', render: (d: string | null) => (d ? formatDatePt(String(d).slice(0, 10)) : '–') },
            { title: 'Vencimento', dataIndex: 'due', render: (d: string) => formatDatePt(d) },
            { title: 'Situação', key: 'st', render: (_: unknown, r) => { const s = situation(r, now); return <><Pill tone={s.tone}>{s.label}</Pill>{r.receipt_reversed && <div style={{ fontSize: 12, marginTop: 4 }}>Recebimento estornado: recupere o valor com o fornecedor</div>}</>; } },
            { title: 'Valor', dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            {
              title: 'Ação',
              key: 'act',
              align: 'right',
              render: (_: unknown, r) => (r.paid_on ? <span style={{ fontSize: 12, color: token.colorTextSecondary }}>Paga em {formatDatePt(r.paid_on)}</span> : (
                <span style={{ whiteSpace: 'nowrap' }}>
                  <Popconfirm title={`Registrar pagamento de ${formatMinor(r.amount_minor)} a ${r.supplier}?`} okText="Registrar" cancelText="Voltar" onConfirm={() => pay(r.id)}><Button size="small" icon={<CheckOutlined />} aria-label={`Registrar pagamento de ${r.supplier}`} loading={paying === r.id}>Registrar pagamento</Button></Popconfirm>{' '}
                  <Popconfirm title={`Cancelar a conta de ${r.supplier}?`} description="Use para uma conta lançada por engano." okText="Cancelar conta" cancelText="Voltar" onConfirm={() => cancel(r.id)}><Button size="small" type="text" danger icon={<CloseOutlined />} aria-label={`Cancelar conta de ${r.supplier}`} disabled={paying === r.id} /></Popconfirm>
                </span>
              )),
            },
          ]}
        />
      </Panel>
    </>
  );
}

function NewBillDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <FormDrawer<{ supplier: string; document?: string; category?: string; due_date: Dayjs; issued_on: Dayjs; amount_minor: number; notes?: string }>
      open={open}
      onClose={onClose}
      title="Nova conta a pagar"
      submitLabel="Lançar conta"
      initialValues={{ due_date: dayjs(), issued_on: dayjs() }}
      onSubmit={async (v, id) => {
        await action('save_bill', { id, ...v, due_date: v.due_date.format('YYYY-MM-DD'), issued_on: v.issued_on.format('YYYY-MM-DD'), amount_minor: Number(v.amount_minor) });
        toast('Conta lançada');
        notifyChanged();
      }}
    >
      <Form.Item name="supplier" label="Fornecedor" rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus />
      </Form.Item>
      <Form.Item name="document" label="Documento">
        <Input maxLength={120} placeholder="NF 1234" />
      </Form.Item>
      <Form.Item name="category" label="Categoria">
        <Input maxLength={80} />
      </Form.Item>
      <Form.Item name="issued_on" label="Emissão" extra="Define o mês da despesa no Resultado por competência." rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="due_date" label="Vencimento" rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="amount_minor" label="Valor" rules={[{ required: true, type: 'number', min: 1, message: 'Informe o valor' }]}>
        <MoneyInput />
      </Form.Item>
      <Form.Item name="notes" label="Observações">
        <Input.TextArea maxLength={2000} rows={2} />
      </Form.Item>
    </FormDrawer>
  );
}
