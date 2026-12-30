import { useMemo } from 'react';
import { t } from '../i18n';
import { Table } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { currentLocale, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { sortAgingBuckets, sumAgingMinor } from '../domain/aging';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { AGING_LABELS, formatDateShort } from '../utils/labels';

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
  const settings = useQuery<{ currency: string; locale: string }>('get_settings');
  const aging = useQuery<AgingRow>('receivables_aging');
  const open = useQuery<OpenRow>('receivables_open', { limit: 500 });
  const payables = useQuery<{ total_minor: number | null }>('payables_open');

  const currency = settings.rows[0]?.currency ?? 'BRL';
  const locale = currentLocale();
  const agingSorted = useMemo(() => sortAgingBuckets(aging.rows), [aging.rows]);
  const totalOpen = useMemo(() => sumAgingMinor(aging.rows), [aging.rows]);
  const parcelasOpen = useMemo(() => aging.rows.reduce((s, r) => s + (r.parcelas ?? 0), 0), [aging.rows]);
  const payablesTotal = payables.error ? null : payables.rows[0]?.total_minor;
  const payablesOpen = payablesTotal == null ? null : Number(payablesTotal);
  const saldo = payablesOpen == null ? null : Number(totalOpen) - payablesOpen;

  useRefetchOnChange(aging, open, settings, payables);
  const fallback = queryFallback(aging, t('Receivables'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title={t('Receivables')} />
      <MetricStrip
        items={[
          { label: t('To receive'), value: formatMinor(totalOpen, currency, locale) },
          {
            label: t('To pay'),
            value: payablesOpen == null ? '—' : formatMinor(payablesOpen, currency, locale),
          },
          {
            label: t('Balance'),
            value: saldo == null ? '—' : formatMinor(saldo, currency, locale),
            emphasize: saldo != null && saldo < 0 ? 'danger' : 'default',
          },
        ]}
      />
      <MetricStrip
        items={[
          { label: t('Open installments'), value: String(parcelasOpen) },
          { label: t('Overdue'), value: String(open.rows.filter((r) => r.days_past > 0).length) },
        ]}
      />
      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
      <Panel title={t('By aging')} padded={false} style={{ overflow: 'hidden' }}>
      <Table<AgingRow>
        size="middle"
        pagination={false}
        dataSource={agingSorted}
        rowKey="bucket"
        locale={{ emptyText: <EmptyState title={t('No open receivables')} description={t('Open installments appear here after you issue invoices.')} /> }}
        columns={[
          { title: t('Bucket'), dataIndex: 'bucket', render: (b: string) => AGING_LABELS[b] ?? b },
          { title: t('Installments'), dataIndex: 'parcelas', align: 'right', onCell: () => ({ style: tabularNums }) },
          {
            title: t('Amount'),
            dataIndex: 'total_minor',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
            render: (v: number) => formatMinor(v, currency, locale),
          },
        ]}
      />
      </Panel>
      <Panel title={t('Upcoming due dates')} padded={false} style={{ overflow: 'hidden' }}>
      <Table<OpenRow>
        scroll={{ x: 520 }}
        loading={open.loading}
        size="middle"
        dataSource={open.rows}
        rowKey="id"
        locale={{ emptyText: <EmptyState title={t('Nothing due')} description={t('Issue invoices to track installments.')} /> }}
        columns={[
          {
            title: t('Invoice'),
            dataIndex: 'invoice_number',
            render: (n: string, r) => <Link to={`/faturas/${r.invoice_id}`}>{n}</Link>,
          },
          { title: t('Customer'), dataIndex: 'client_name' },
          { title: t('Due date'), dataIndex: 'due_date', render: (d: string) => formatDateShort(d, locale) },
          {
            title: t('Amount'),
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
