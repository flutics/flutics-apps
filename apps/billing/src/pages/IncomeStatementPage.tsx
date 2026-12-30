import { t } from '../i18n';
import { useMemo, useState, type CSSProperties } from 'react';
import { Segmented, Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { currentLocale, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';

type Row = { month: string; revenue_accrual: number; credits_accrual: number; expense_accrual: number; revenue_cash: number; expense_cash: number };
type Basis = 'accrual' | 'cash';
type Line = { month: string; credits: number; inn: number; out: number; result: number };
const money = (n: number) => formatMinor(n);

const monthLabel = (iso: string) => new Date(`${String(iso).slice(0, 7)}-15T12:00:00`).toLocaleDateString(currentLocale(), { month: 'short', year: 'numeric' });

/** Income by month on one of two bases; both come from the same query so the toggle never refetches. */
export function IncomeStatementPage() {
  const q = useQuery<Row>('income_statement');
  useRefetchOnChange(q);
  const [basis, setBasis] = useState<Basis>('accrual');

  const rows = useMemo<Line[]>(
    () => q.rows.map((r) => {
      const inn = basis === 'accrual' ? Number(r.revenue_accrual) - Number(r.credits_accrual) : Number(r.revenue_cash);
      const out = basis === 'accrual' ? Number(r.expense_accrual) : Number(r.expense_cash);
      return { month: r.month, credits: Number(r.credits_accrual), inn, out, result: inn - out };
    }),
    [q.rows, basis],
  );

  const fallback = queryFallback(q, t('Income statement'));
  if (fallback) return fallback;

  const sum = (f: (r: Line) => number) => rows.reduce((s, r) => s + f(r), 0);
  const neg = (n: number): CSSProperties => ({ ...tabularNums, color: n < 0 ? '#c0392b' : undefined });
  const accrual = basis === 'accrual';

  return (
    <>
      <PageHeader title={t('Income statement')} extra={<Segmented<Basis> value={basis} onChange={setBasis} options={[{ value: 'accrual', label: t('Accrual') }, { value: 'cash', label: t('Cash') }]} />} />
      <MetricStrip
        items={[
          { label: accrual ? t('Net income') : t('Received'), value: formatMinor(sum((r) => r.inn)), emphasize: 'success' },
          { label: accrual ? t('Expenses') : t('Paid'), value: formatMinor(sum((r) => r.out)) },
          { label: t('Income statement'), value: formatMinor(sum((r) => r.result)) },
        ]}
      />
      <Panel title={t('Per month')} padded={false} style={{ overflow: 'hidden', marginTop: 16 }}>
        <Table<Line>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="month"
          scroll={{ x: 640 }}
          locale={{ emptyText: <EmptyState title={t('No movement during the period')} /> }}
          columns={[
            { title: t('Month'), dataIndex: 'month', render: (m: string) => monthLabel(m) },
            { title: accrual ? t('Net income') : t('Received'), dataIndex: 'inn', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
            ...(accrual ? [{ title: t('Credits already written off'), dataIndex: 'credits', align: 'right' as const, onCell: () => ({ style: tabularNums }), render: money }] : []),
            { title: accrual ? t('Expenses') : t('Paid'), dataIndex: 'out', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
            { title: t('Income statement'), dataIndex: 'result', align: 'right', onCell: (r) => ({ style: neg(r.result) }), render: money },
          ]}
        />
      </Panel>
      <p style={{ marginTop: 12, opacity: 0.65, fontSize: 13 }}>
        {accrual
          ? t('Accrual: revenue comes in the month in which the invoice is issued, minus credit notes for the month; the expense is entered on the day the account is posted (purchases, upon receipt). Voided invoices and canceled or rejected accounts are left out.')
          : t('Cash: what was actually received and paid each month, equal to cash flow.')}{' '}
        {t('BRL only; requires finance access.')}
      </p>
    </>
  );
}
