import { useEffect, useMemo, useState } from 'react';
import { Button, Card, DatePicker, Form, Input, Popconfirm, Segmented, Select, Table, theme } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import { CheckOutlined, CloseOutlined, PlusOutlined } from '@ant-design/icons';
import { action, Link, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, MoneyInput, friendlyError, notifyChanged, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import {
  billMatch,
  matchLabel,
  matchTone,
  poStatusLabel,
  remainingToBill,
  type PoMatchRow,
} from '../domain/threeWayMatch';

type Bill = {
  id: string;
  supplier: string;
  document: string | null;
  category: string | null;
  due: string;
  issued_on?: string | null;
  amount_minor: number;
  currency?: string | null;
  paid_on: string | null;
  receipt_reversed?: boolean;
  po_id?: string | null;
  po_number?: string | null;
};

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
  const poResult = useQuery<PoMatchRow>('po_matching');
  useRefetchOnChange(result);
  useRefetchOnChange(poResult);
  // Inventory cannot call Billing, so Billing opens the payables of new purchase receipts when the page opens.
  useEffect(() => {
    action('bill_receipts', {}).then(notifyChanged, (e) => /permiss/i.test(friendlyError(e)) || toast(friendlyError(e), 'error'));
  }, []);
  const bills = useMemo(() => result.rows.map((b) => ({ ...b, amount_minor: Number(b.amount_minor), due: String(b.due).slice(0, 10), paid_on: b.paid_on ? String(b.paid_on).slice(0, 10) : null })), [result.rows]);
  const poById = useMemo(() => {
    const map = new Map<string, PoMatchRow>();
    for (const r of poResult.rows) {
      map.set(String(r.po_id), {
        ...r,
        ordered_minor: Number(r.ordered_minor),
        received_minor: Number(r.received_minor),
        billed_minor: Number(r.billed_minor),
      });
    }
    return map;
  }, [poResult.rows]);
  const poOptions = useMemo(
    () =>
      [...poById.values()].filter((p) => p.currency === 'BRL').map((p) => ({
        value: p.po_id,
        label: `${p.po_number} · ${p.supplier}`,
        po: p,
      })),
    [poById],
  );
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
      <PageHeader
        title="Contas a pagar"
        subtitle={
          <>
            Contas de fornecedores e despesas, por vencimento.{' '}
            <Link to="/recorrentes">Modelos recorrentes</Link>
          </>
        }
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>Nova conta</Button>}
      />
      <NewBillDrawer open={creating} onClose={() => setCreating(false)} poOptions={poOptions} />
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
          expandable={{
            rowExpandable: (r) => billMatch(r, poById) !== null,
            expandedRowRender: (r) => {
              const po = r.po_id ? poById.get(String(r.po_id)) : undefined;
              if (!po) return null;
              return (
                <Card size="small" title="Conferência do pedido (3 vias)" style={{ margin: '8px 0' }}>
                  <div style={{ fontSize: 13, marginBottom: 8 }}>
                    {po.po_number} · {po.supplier} · {poStatusLabel(po.status)}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, ...tabularNums }}>
                    <div><div style={{ fontSize: 12, color: token.colorTextSecondary }}>Pedido</div>{formatMinor(po.ordered_minor)}</div>
                    <div><div style={{ fontSize: 12, color: token.colorTextSecondary }}>Recebido</div>{formatMinor(po.received_minor)}</div>
                    <div><div style={{ fontSize: 12, color: token.colorTextSecondary }}>Faturado</div>{formatMinor(po.billed_minor)}</div>
                  </div>
                </Card>
              );
            },
          }}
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
            {
              title: 'Situação',
              key: 'st',
              render: (_: unknown, r) => {
                const s = situation(r, now);
                const m = billMatch(r, poById);
                return (
                  <>
                    <Pill tone={s.tone}>{s.label}</Pill>
                    {m ? <div style={{ marginTop: 4 }}><Pill tone={matchTone(m)}>{matchLabel(m)}</Pill></div> : null}
                    {r.receipt_reversed && <div style={{ fontSize: 12, marginTop: 4 }}>Recebimento estornado: recupere o valor com o fornecedor</div>}
                  </>
                );
              },
            },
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

type NewBillValues = {
  supplier: string;
  document?: string;
  category?: string;
  due_date: Dayjs;
  issued_on: Dayjs;
  amount_minor: number;
  notes?: string;
  po_id?: string;
  po_number?: string;
};

function NewBillDrawer({
  open,
  onClose,
  poOptions,
}: {
  open: boolean;
  onClose: () => void;
  poOptions: { value: string; label: string; po: PoMatchRow }[];
}) {
  const [form] = Form.useForm<NewBillValues>();

  return (
    <FormDrawer<NewBillValues>
      open={open}
      onClose={onClose}
      title="Nova conta a pagar"
      submitLabel="Lançar conta"
      form={form}
      initialValues={{ due_date: dayjs(), issued_on: dayjs() }}
      onSubmit={async (v, id) => {
        await action('save_bill', {
          id,
          supplier: v.supplier,
          document: v.document,
          category: v.category,
          due_date: v.due_date.format('YYYY-MM-DD'),
          issued_on: v.issued_on.format('YYYY-MM-DD'),
          amount_minor: Number(v.amount_minor),
          notes: v.notes,
          po_id: v.po_id ?? '',
          po_number: v.po_number ?? '',
        });
        toast('Conta lançada');
        notifyChanged();
      }}
    >
      <Form.Item name="po_id" label="Pedido de compra">
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder="Vincular a um pedido (opcional)"
          options={poOptions}
          onChange={(poId: string | undefined) => {
            if (!poId) {
              form.setFieldsValue({ po_number: undefined });
              return;
            }
            const opt = poOptions.find((o) => o.value === poId);
            if (!opt) return;
            const patch: Partial<NewBillValues> = {
              po_number: opt.po.po_number,
              supplier: opt.po.supplier,
            };
            // Replace a document the previous pedido filled in; keep one typed by hand.
            const doc = form.getFieldValue('document');
            if (!doc || doc === form.getFieldValue('po_number')) patch.document = opt.po.po_number;
            const rest = remainingToBill(opt.po);
            patch.amount_minor = rest > 0 ? rest : undefined;
            form.setFieldsValue(patch);
          }}
        />
      </Form.Item>
      <Form.Item name="po_number" hidden>
        <Input />
      </Form.Item>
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
