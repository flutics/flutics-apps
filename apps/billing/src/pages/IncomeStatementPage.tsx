import { useMemo, useState, type CSSProperties } from 'react';
import { Segmented, Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';

type Row = { month: string; revenue_accrual: number; credits_accrual: number; expense_accrual: number; revenue_cash: number; expense_cash: number };
type Basis = 'accrual' | 'cash';
type Line = { month: string; credits: number; inn: number; out: number; result: number };
const money = (n: number) => formatMinor(n);

const monthLabel = (iso: string) => new Date(`${String(iso).slice(0, 7)}-15T12:00:00`).toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });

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

  const fallback = queryFallback(q, 'Resultado');
  if (fallback) return fallback;

  const sum = (f: (r: Line) => number) => rows.reduce((s, r) => s + f(r), 0);
  const neg = (n: number): CSSProperties => ({ ...tabularNums, color: n < 0 ? '#c0392b' : undefined });
  const accrual = basis === 'accrual';

  return (
    <>
      <PageHeader title="Resultado" extra={<Segmented<Basis> value={basis} onChange={setBasis} options={[{ value: 'accrual', label: 'Competência' }, { value: 'cash', label: 'Caixa' }]} />} />
      <MetricStrip
        items={[
          { label: accrual ? 'Receita líquida' : 'Recebido', value: formatMinor(sum((r) => r.inn)), emphasize: 'success' },
          { label: accrual ? 'Despesas' : 'Pago', value: formatMinor(sum((r) => r.out)) },
          { label: 'Resultado', value: formatMinor(sum((r) => r.result)) },
        ]}
      />
      <Panel title="Por mês" padded={false} style={{ overflow: 'hidden', marginTop: 16 }}>
        <Table<Line>
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="month"
          scroll={{ x: 640 }}
          locale={{ emptyText: <EmptyState title="Sem movimento no período" /> }}
          columns={[
            { title: 'Mês', dataIndex: 'month', render: (m: string) => monthLabel(m) },
            { title: accrual ? 'Receita líquida' : 'Recebido', dataIndex: 'inn', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
            ...(accrual ? [{ title: 'Créditos já abatidos', dataIndex: 'credits', align: 'right' as const, onCell: () => ({ style: tabularNums }), render: money }] : []),
            { title: accrual ? 'Despesas' : 'Pago', dataIndex: 'out', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
            { title: 'Resultado', dataIndex: 'result', align: 'right', onCell: (r) => ({ style: neg(r.result) }), render: money },
          ]}
        />
      </Panel>
      <p style={{ marginTop: 12, opacity: 0.65, fontSize: 13 }}>
        {accrual
          ? 'Competência: a receita entra no mês em que a fatura é emitida, menos as notas de crédito do mês; a despesa entra no dia em que a conta é lançada (compras, no recebimento). Faturas anuladas e contas canceladas ou rejeitadas ficam de fora.'
          : 'Caixa: o que foi recebido e pago de fato em cada mês, igual ao fluxo de caixa.'}{' '}
        Só em reais; precisa de acesso ao financeiro.
      </p>
    </>
  );
}
