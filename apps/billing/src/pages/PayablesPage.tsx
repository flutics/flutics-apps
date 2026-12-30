import { t } from '../i18n';
import { useMemo, useState } from 'react';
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
  if (b.paid_on) return { label: t('Paid'), tone: 'success' };
  if (b.due < now) return { label: t('Overdue'), tone: 'danger' };
  if (b.due === now) return { label: t('Win today'), tone: 'warning' };
  return { label: t('Due soon'), tone: 'neutral' };
}

export function PayablesPage() {
  const { token } = theme.useToken();
  const result = useQuery<Bill>('bills_list');
  const poResult = useQuery<PoMatchRow>('po_matching');
  useRefetchOnChange(result);
  useRefetchOnChange(poResult);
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
      toast(t('Registered payment'));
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
      toast(t('Account canceled'));
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setPaying(null);
      notifyChanged();
    }
  };

  const fallback = queryFallback(result, t('Payables'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title={t('Payables')}
        subtitle={
          <>
            {t('Supplier and expense accounts, by due date.')}{' '}
            <Link to="/recorrentes">{t('Recurring templates')}</Link>
          </>
        }
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>{t('New account')}</Button>}
      />
      <NewBillDrawer open={creating} onClose={() => setCreating(false)} poOptions={poOptions} />
      <MetricStrip
        items={[
          { label: t('Total payable'), value: formatMinor(sum(open)) },
          { label: t('Overdue'), value: formatMinor(sum(late)), emphasize: late.length ? 'danger' : 'default' },
          { label: t('Expires in 7 days'), value: formatMinor(sum(week)), emphasize: week.length ? 'warning' : 'default' },
          { label: t('Paid in 30 days'), value: formatMinor(sum(paidRecent)), emphasize: 'success' },
        ]}
      />
      <div className="billing-hscroll" style={{ margin: '16px 0' }}>
        <Segmented
          aria-label={t('Filter accounts')}
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          options={[
            { value: 'open', label: `${t('Open')} · ${open.length}` },
            { value: 'late', label: `${t('Overdue')} · ${late.length}` },
            { value: 'week', label: `${t('This week')} · ${week.length}` },
            { value: 'paid', label: `${t('Paid')} · ${bills.length - open.length}` },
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
                <Card size="small" title={t('Checking the order (3 copies)')} style={{ margin: '8px 0' }}>
                  <div style={{ fontSize: 13, marginBottom: 8 }}>
                    {po.po_number} · {po.supplier} · {poStatusLabel(po.status)}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, ...tabularNums }}>
                    <div><div style={{ fontSize: 12, color: token.colorTextSecondary }}>{t('Order')}</div>{formatMinor(po.ordered_minor)}</div>
                    <div><div style={{ fontSize: 12, color: token.colorTextSecondary }}>{t('Received')}</div>{formatMinor(po.received_minor)}</div>
                    <div><div style={{ fontSize: 12, color: token.colorTextSecondary }}>{t('Invoiced')}</div>{formatMinor(po.billed_minor)}</div>
                  </div>
                </Card>
              );
            },
          }}
          locale={{ emptyText: <EmptyState title={t('No accounts here')} description={t('Posted accounts appear in this filter according to their due date.')} /> }}
          columns={[
            { title: t('Supplier'), dataIndex: 'supplier' },
            {
              title: t('Document'),
              dataIndex: 'document',
              render: (d: string | null, r) => (
                <>
                  <div>{d ?? '—'}</div>
                  {r.po_number && r.po_number !== d ? <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{t('Purchase order: {{number}}', { number: r.po_number })}</div> : null}
                  {r.category ? <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{r.category}</div> : null}
                </>
              ),
            },
            { title: t('Emission'), dataIndex: 'issued_on', render: (d: string | null) => (d ? formatDatePt(String(d).slice(0, 10)) : '–') },
            { title: t('Due date'), dataIndex: 'due', render: (d: string) => formatDatePt(d) },
            {
              title: t('Status'),
              key: 'st',
              render: (_: unknown, r) => {
                const s = situation(r, now);
                const m = billMatch(r, poById);
                return (
                  <>
                    <Pill tone={s.tone}>{s.label}</Pill>
                    {m ? <div style={{ marginTop: 4 }}><Pill tone={matchTone(m)}>{matchLabel(m)}</Pill></div> : null}
                    {r.receipt_reversed && <div style={{ fontSize: 12, marginTop: 4 }}>{t('Receipt reversed: recover the amount from the supplier')}</div>}
                  </>
                );
              },
            },
            { title: t('Amount'), dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            {
              title: t('Action'),
              key: 'act',
              align: 'right',
              render: (_: unknown, r) => (r.paid_on ? <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{t('Paid on {{date}}', { date: formatDatePt(r.paid_on) })}</span> : (
                <span style={{ whiteSpace: 'nowrap' }}>
                  <Popconfirm title={t('Register payment of {{amount}} to {{supplier}}?', { amount: formatMinor(r.amount_minor), supplier: r.supplier })} okText={t('Register')} cancelText={t('Back')} onConfirm={() => pay(r.id)}><Button size="small" icon={<CheckOutlined />} aria-label={t('Register payment for {{supplier}}', { supplier: r.supplier })} loading={paying === r.id}>{t('Register payment')}</Button></Popconfirm>{' '}
                  <Popconfirm title={t('Cancel {{supplier}} account?', { supplier: r.supplier })} description={t('Use for an account launched in error.')} okText={t('Cancel account')} cancelText={t('Back')} onConfirm={() => cancel(r.id)}><Button size="small" type="text" danger icon={<CloseOutlined />} aria-label={t('Cancel {{supplier}} account', { supplier: r.supplier })} disabled={paying === r.id} /></Popconfirm>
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
      title={t('New account payable')}
      submitLabel={t('Launch account')}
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
        toast(t('Account launched'));
        notifyChanged();
      }}
    >
      <Form.Item name="po_id" label={t('Purchase order')}>
        <Select
          allowClear
          showSearch
          optionFilterProp="label"
          placeholder={t('Link to an order (optional)')}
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
      <Form.Item name="supplier" label={t('Supplier')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus />
      </Form.Item>
      <Form.Item name="document" label={t('Document')}>
        <Input maxLength={120} placeholder="NF 1234" />
      </Form.Item>
      <Form.Item name="category" label={t('Category')}>
        <Input maxLength={80} />
      </Form.Item>
      <Form.Item name="issued_on" label={t('Emission')} extra={t('Defines the month of the expense in Result by accrual.')} rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="due_date" label={t('Due date')} rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="amount_minor" label={t('Amount')} rules={[{ required: true, type: 'number', min: 1, message: t('Enter the value') }]}>
        <MoneyInput />
      </Form.Item>
      <Form.Item name="notes" label={t('Notes')}>
        <Input.TextArea maxLength={2000} rows={2} />
      </Form.Item>
    </FormDrawer>
  );
}
