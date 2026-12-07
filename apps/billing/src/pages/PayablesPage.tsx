import { useMemo, useState } from 'react';
import { Button, Segmented, Table } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt } from '../utils/labels';
import { DEMO_BILLS, type Bill } from './payablesDemo';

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
  const [bills, setBills] = useState(DEMO_BILLS);
  const [filter, setFilter] = useState<Filter>('open');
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

  const pay = (id: string) => setBills((all) => all.map((b) => (b.id === id ? { ...b, paid_on: now } : b)));

  return (
    <>
      <PageHeader title="Contas a pagar" subtitle="Contas de fornecedores e despesas, por vencimento." />
      <MetricStrip
        items={[
          { label: 'Total a pagar', value: formatMinor(sum(open)) },
          { label: 'Vencidas', value: formatMinor(sum(late)), emphasize: late.length ? 'danger' : 'default' },
          { label: 'Vencem em 7 dias', value: formatMinor(sum(week)), emphasize: week.length ? 'warning' : 'default' },
          { label: 'Pago em 30 dias', value: formatMinor(sum(paidRecent)), emphasize: 'success' },
        ]}
      />
      <div style={{ margin: '16px 0' }}>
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
          scroll={{ x: 760 }}
          locale={{ emptyText: <EmptyState title="Nenhuma conta aqui" description="Contas lançadas aparecem neste filtro conforme o vencimento." /> }}
          columns={[
            { title: 'Fornecedor', dataIndex: 'supplier' },
            { title: 'Documento', dataIndex: 'document', render: (d: string, r) => (<><div>{d}</div><div style={{ fontSize: 12, opacity: 0.65 }}>{r.category}</div></>) },
            { title: 'Vencimento', dataIndex: 'due', render: (d: string) => formatDatePt(d) },
            { title: 'Situação', key: 'st', render: (_: unknown, r) => { const s = situation(r, now); return <Pill tone={s.tone}>{s.label}</Pill>; } },
            { title: 'Valor', dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            {
              title: 'Ação',
              key: 'act',
              align: 'right',
              render: (_: unknown, r) => (r.paid_on ? <span style={{ fontSize: 12, opacity: 0.65 }}>Paga em {formatDatePt(r.paid_on)}</span> : <Button size="small" icon={<CheckOutlined />} aria-label={`Registrar pagamento de ${r.supplier}`} onClick={() => pay(r.id)}>Registrar pagamento</Button>),
            },
          ]}
        />
      </Panel>
    </>
  );
}
