import { Table, theme } from 'antd';
import { useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { PageHeader, Panel, queryFallback } from '../components/ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { SOURCE_LABEL } from '../utils/labels';

type Forecast = { month: string; weighted_minor: number; open_minor: number };
type Revenue = { month: string; revenue_minor: number };
type Funnel = { created: number; sent: number; accepted: number; ordered: number };
type Owner = { owner_name: string; won: number; lost: number; won_minor: number; cycle_days: number };
type Source = { source: string; won: number; lost: number };

const MONTH_NAMES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const monthLabel = (ym: string) => MONTH_NAMES[Number(ym.slice(5, 7)) - 1] ?? ym;

const pct = (a: number, b: number) => (a + b ? Math.round((a / (a + b)) * 100) : 0);

/** Horizontal bars sized against the largest value; the number sits at the end of the bar. */
function Bars({ rows, color }: { rows: { label: string; value: number; note?: string }[]; color: string }) {
  const { token } = theme.useToken();
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <div style={{ fontSize: 13, color: token.colorTextTertiary }}>Sem dados no período.</div>;
  return (
    <div role="list" style={{ display: 'grid', gridTemplateColumns: 'minmax(64px, 110px) 1fr auto', alignItems: 'center', gap: '10px 12px' }}>
      {rows.map((r) => (
        <div role="listitem" key={r.label} style={{ display: 'contents' }}>
          <span style={{ fontSize: 13, color: token.colorTextSecondary }}>{r.label}</span>
          <div style={{ background: token.colorFillQuaternary, borderRadius: 6, height: 14 }} aria-hidden="true">
            <div style={{ width: `${(r.value / max) * 100}%`, background: color, height: '100%', borderRadius: 6 }} />
          </div>
          <span style={{ ...tabularNums, fontSize: 13, textAlign: 'right' }}>{r.note ?? r.value}</span>
        </div>
      ))}
    </div>
  );
}

export function ReportsPage() {
  const { token } = theme.useToken();
  const forecastQ = useQuery<Forecast>('reports_forecast');
  const revenueQ = useQuery<Revenue>('reports_revenue');
  const funnelQ = useQuery<Funnel>('reports_funnel');
  const ownerQ = useQuery<Owner>('reports_by_owner');
  const sourceQ = useQuery<Source>('reports_by_source');
  useRefetchOnChange(forecastQ, revenueQ, funnelQ, ownerQ, sourceQ);
  const loading = forecastQ.loading || revenueQ.loading || funnelQ.loading || ownerQ.loading || sourceQ.loading;
  const fallback = [forecastQ, revenueQ, funnelQ, ownerQ, sourceQ].map((q) => queryFallback(q, 'Relatórios')).find(Boolean);
  if (fallback) return fallback;
  const forecastRows = forecastQ.rows;
  const revenueRows = revenueQ.rows;
  const byOwner = ownerQ.rows;
  const bySource = sourceQ.rows;
  const funnel = funnelQ.rows[0] ?? { created: 0, sent: 0, accepted: 0, ordered: 0 };
  const quoteFunnel = [
    { label: 'Criados', count: Number(funnel.created) },
    { label: 'Enviados', count: Number(funnel.sent) },
    { label: 'Aceitos', count: Number(funnel.accepted) },
    { label: 'Viraram pedido', count: Number(funnel.ordered) },
  ];
  const won = byOwner.reduce((s, t) => s + Number(t.won), 0);
  const lost = byOwner.reduce((s, t) => s + Number(t.lost), 0);
  const wonValue = byOwner.reduce((s, t) => s + Number(t.won_minor), 0);
  const forecast = forecastRows.reduce((s, m) => s + Number(m.weighted_minor), 0);
  const sent = Number(funnel.sent);
  const accepted = Number(funnel.accepted);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader title="Relatórios" subtitle="Previsão dos próximos quatro meses; receita e desempenho dos últimos seis." />
      <MetricStrip
        items={[
          { label: 'Previsão ponderada (4 meses)', value: formatMinor(forecast) },
          { label: 'Ganho em 6 meses', value: formatMinor(wonValue), emphasize: 'success' },
          { label: 'Taxa de vitória', value: `${pct(won, lost)}%` },
          { label: 'Orçamentos aceitos', value: `${pct(accepted, sent - accepted)}%` },
        ]}
      />
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))' }}>
        <Panel title="Previsão por mês de fechamento">
          <Bars color={token.colorPrimary} rows={forecastRows.map((m) => ({ label: monthLabel(m.month), value: Number(m.weighted_minor), note: formatMinor(Number(m.weighted_minor)) }))} />
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 12 }}>Valor das oportunidades abertas vezes a probabilidade, pela data de fechamento prevista.</div>
        </Panel>
        <Panel title="Receita por mês">
          <Bars color={token.colorSuccess} rows={revenueRows.map((m) => ({ label: monthLabel(m.month), value: Number(m.revenue_minor), note: formatMinor(Number(m.revenue_minor)) }))} />
        </Panel>
        <Panel title="Do orçamento ao pedido">
          <Bars color={token.colorPrimary} rows={quoteFunnel.map((q) => ({ label: q.label, value: q.count }))} />
        </Panel>
      </div>
      <Panel title="Desempenho por vendedor" padded={false} style={{ overflow: 'hidden' }}>
        <Table
          loading={loading}
          size="middle"
          pagination={false}
          scroll={{ x: 560 }}
          rowKey="owner_name"
          dataSource={byOwner}
          columns={[
            { title: 'Vendedor', dataIndex: 'owner_name' },
            { title: 'Ganhas', dataIndex: 'won', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Perdidas', dataIndex: 'lost', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Vitória', key: 'rate', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => `${pct(Number(r.won), Number(r.lost))}%` },
            { title: 'Ciclo médio', dataIndex: 'cycle_days', align: 'right', onCell: () => ({ style: tabularNums }), render: (d: number) => `${d} dias` },
            { title: 'Valor ganho', dataIndex: 'won_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(Number(v)) },
          ]}
        />
      </Panel>
      <Panel title="Resultado por origem" padded={false} style={{ overflow: 'hidden' }}>
        <Table
          loading={loading}
          size="middle"
          pagination={false}
          scroll={{ x: 420 }}
          rowKey="source"
          dataSource={bySource}
          columns={[
            { title: 'Origem', dataIndex: 'source', render: (v: string) => SOURCE_LABEL[v] ?? v },
            { title: 'Ganhas', dataIndex: 'won', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Perdidas', dataIndex: 'lost', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Vitória', key: 'rate', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => `${pct(Number(r.won), Number(r.lost))}%` },
          ]}
        />
      </Panel>
    </div>
  );
}
