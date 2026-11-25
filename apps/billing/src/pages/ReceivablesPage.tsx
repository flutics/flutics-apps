import { useMemo } from 'react';
import { Table, theme } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { EmptyState } from '../components/EmptyState';
import { MetricStrip } from '../components/MetricStrip';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
import { SampleDataBar } from '../components/SampleDataBar';
import { sortAgingBuckets, sumAgingMinor } from '../domain/aging';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { AGING_LABELS, formatDatePt } from '../utils/labels';

type AgingRow = { bucket: string; parcelas: number; total_minor: number; currency: string };
type OpenRow = {
  id: string;
  invoice_id: string;
  seq: number;
  due_date: string;
  amount_minor: number;
  status: string;
  invoice_number: string;
  currency: string;
  client_name: string;
  days_past: number;
};

export function ReceivablesPage() {
  const { token } = theme.useToken();
  const settings = useQuery<{ currency: string; locale: string }>('get_settings');
  const aging = useQuery<AgingRow>('receivables_aging');
  const open = useQuery<OpenRow>('receivables_open', { limit: 50 });

  const currency = settings.rows[0]?.currency ?? 'BRL';
  const locale = settings.rows[0]?.locale ?? 'pt-BR';
  const agingSorted = useMemo(() => sortAgingBuckets(aging.rows), [aging.rows]);
  const totalOpen = useMemo(() => sumAgingMinor(aging.rows), [aging.rows]);
  const parcelasOpen = useMemo(() => aging.rows.reduce((s, r) => s + (r.parcelas ?? 0), 0), [aging.rows]);

  if (aging.loading && !aging.rows.length) return <PageSkeleton rows={6} />;

  return (
    <>
      <SampleDataBar onDone={() => { aging.refetch(); open.refetch(); }} />
      <PageHeader title="Recebíveis" />
      <MetricStrip
        items={[
          { label: 'Total em aberto', value: formatMinor(totalOpen, currency, locale) },
          { label: 'Parcelas em aberto', value: String(parcelasOpen) },
          { label: 'Vencidas', value: String(open.rows.filter((r) => r.days_past > 0).length) },
        ]}
      />
      <Table<AgingRow>
        size="middle"
        pagination={false}
        sticky
        style={{ marginBottom: token.marginLG }}
        dataSource={agingSorted}
        rowKey="bucket"
        locale={{ emptyText: <EmptyState title="Nenhum recebível em aberto" /> }}
        columns={[
          { title: 'Faixa', dataIndex: 'bucket', render: (b: string) => AGING_LABELS[b] ?? b },
          { title: 'Parcelas', dataIndex: 'parcelas', align: 'right', onCell: () => ({ style: tabularNums }) },
          {
            title: 'Valor',
            dataIndex: 'total_minor',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
            render: (v: number) => formatMinor(v, currency, locale),
          },
        ]}
      />
      <PageHeader title="Próximos vencimentos" />
      <Table<OpenRow>
        size="middle"
        sticky
        dataSource={open.rows}
        rowKey="id"
        locale={{ emptyText: <EmptyState title="Nada a vencer" description="Emita faturas para acompanhar parcelas." /> }}
        columns={[
          {
            title: 'Fatura',
            dataIndex: 'invoice_number',
            render: (n: string, r) => <Link to={`/faturas/${r.invoice_id}`}>{n}</Link>,
          },
          { title: 'Cliente', dataIndex: 'client_name' },
          { title: 'Vencimento', dataIndex: 'due_date', render: (d: string) => formatDatePt(d, locale) },
          {
            title: 'Valor',
            dataIndex: 'amount_minor',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
            render: (v: number, r) => formatMinor(v, r.currency, locale),
          },
        ]}
      />
    </>
  );
}