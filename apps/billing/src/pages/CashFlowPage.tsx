import { useMemo, type CSSProperties } from 'react';
import { Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { formatMinor, tabularNums } from '../utils/formatMoney';

type Row = { month: string; in_actual: number; out_actual: number; in_expected: number; out_expected: number };

const monthLabel = (iso: string) => {
  const d = new Date(`${String(iso).slice(0, 7)}-15T12:00:00`);
  return d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
};

export function CashFlowPage() {
  const flow = useQuery<Row>('cash_flow');
  useRefetchOnChange(flow);

  // A month is "past" until it is the current one; the current month shows both what happened and what is still due.
  const rows = useMemo(() => {
    const now = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(new Date()).slice(0, 7); // same zone as the query
    let balance = 0;
    return flow.rows.map((r) => {
      const past = String(r.month).slice(0, 7) < now;
      const inn = Number(r.in_actual) + (past ? 0 : Number(r.in_expected));
      const out = Number(r.out_actual) + (past ? 0 : Number(r.out_expected));
      balance += inn - out;
      return { ...r, inn, out, result: inn - out, balance };
    });
  }, [flow.rows]);

  const fallback = queryFallback(flow, 'Fluxo de caixa');
  if (fallback) return fallback;

  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  const money = (n: number) => formatMinor(n);
  const neg = (n: number): CSSProperties => ({ ...tabularNums, color: n < 0 ? '#c0392b' : undefined });

  return (
    <>
      <PageHeader title="Fluxo de caixa" />
      <MetricStrip
        items={[
          { label: 'Recebido no período', value: money(sum((r) => Number(r.in_actual))), emphasize: 'success' },
          { label: 'Pago no período', value: money(sum((r) => Number(r.out_actual))) },
          { label: 'A receber', value: money(sum((r) => Number(r.in_expected))) },
          { label: 'A pagar', value: money(sum((r) => Number(r.out_expected))), emphasize: 'warning' },
        ]}
      />
      <Panel title="Por mês" padded={false} style={{ overflow: 'hidden', marginTop: 16 }}>
        <Table
          size="middle"
          pagination={false}
          dataSource={rows}
          rowKey="month"
          scroll={{ x: 760 }}
          locale={{ emptyText: <EmptyState title="Sem movimento no período" /> }}
          columns={[
            { title: 'Mês', dataIndex: 'month', render: (m: string) => monthLabel(m) },
            { title: 'Entradas', dataIndex: 'inn', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
            { title: 'Saídas', dataIndex: 'out', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
            { title: 'Resultado', dataIndex: 'result', align: 'right', onCell: (r) => ({ style: neg(r.result) }), render: money },
            { title: 'Saldo acumulado', dataIndex: 'balance', align: 'right', onCell: (r) => ({ style: neg(r.balance) }), render: money },
          ]}
        />
      </Panel>
      <p style={{ marginTop: 12, opacity: 0.65, fontSize: 13 }}>
        Meses passados mostram o que foi recebido e pago. O mês atual e os próximos somam o que está previsto em parcelas e contas em aberto; o atrasado entra no mês atual. Regime de caixa, só em reais; precisa de acesso ao financeiro.
      </p>
    </>
  );
}
