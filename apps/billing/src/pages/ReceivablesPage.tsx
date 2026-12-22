import { useMemo } from 'react';
import { Table } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { sortAgingBuckets, sumAgingMinor } from '../domain/aging';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { AGING_LABELS, formatDatePt } from '../utils/labels';

type AgingRow = { bucket: string; parcelas: number; total_minor: number; currency: string };
type BillRow = { amount_minor: number; paid_on: string | null; status: string };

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
  const settings = useQuery<{ currency: string; locale: string }>('get_settings');
  const aging = useQuery<AgingRow>('receivables_aging');
  const open = useQuery<OpenRow>('receivables_open', { limit: 500 });
  const bills = useQuery<BillRow>('bills_list');

  const currency = settings.rows[0]?.currency ?? 'BRL';
  const locale = settings.rows[0]?.locale ?? 'pt-BR';
  const agingSorted = useMemo(() => sortAgingBuckets(aging.rows), [aging.rows]);
  const totalOpen = useMemo(() => sumAgingMinor(aging.rows), [aging.rows]);
  const parcelasOpen = useMemo(() => aging.rows.reduce((s, r) => s + (r.parcelas ?? 0), 0), [aging.rows]);
  const payablesOpen = useMemo(() => {
    if (bills.error) return null;
    return bills.rows
      .filter((b) => b.status === 'open' && !b.paid_on)
      .reduce((s, b) => s + Number(b.amount_minor), 0);
  }, [bills.rows, bills.error]);
  const saldo = payablesOpen == null ? null : Number(totalOpen) - payablesOpen;

  useRefetchOnChange(aging, open, settings, bills);
  const fallback = queryFallback(aging, 'Recebíveis');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title="Recebíveis" />
      <MetricStrip
        items={[
          { label: 'A receber', value: formatMinor(totalOpen, currency, locale) },
          {
            label: 'A pagar',
            value: payablesOpen == null ? '—' : formatMinor(payablesOpen, currency, locale),
          },
          {
            label: 'Saldo',
            value: saldo == null ? '—' : formatMinor(saldo, currency, locale),
            emphasize: saldo != null && saldo < 0 ? 'danger' : 'default',
          },
        ]}
      />
      <MetricStrip
        items={[
          { label: 'Parcelas em aberto', value: String(parcelasOpen) },
          { label: 'Vencidas', value: String(open.rows.filter((r) => r.days_past > 0).length) },
        ]}
      />
      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
      <Panel title="Por atraso" padded={false} style={{ overflow: 'hidden' }}>
      <Table<AgingRow>
        size="middle"
        pagination={false}
        dataSource={agingSorted}
        rowKey="bucket"
        locale={{ emptyText: <EmptyState title="Nenhum recebível em aberto" description="Parcelas em aberto aparecem aqui após emitir faturas." /> }}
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
      </Panel>
      <Panel title="Próximos vencimentos" padded={false} style={{ overflow: 'hidden' }}>
      <Table<OpenRow>
        scroll={{ x: 520 }}
        loading={open.loading}
        size="middle"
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
      </Panel>
      </div>
    </>
  );
}