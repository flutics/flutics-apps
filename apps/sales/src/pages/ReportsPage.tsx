import { Table, theme } from 'antd';
import { MetricStrip } from '../components/MetricStrip';
import { PageHeader, Panel } from '../components/ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { BY_SOURCE, BY_TEAM, FORECAST_BY_MONTH, MONTHS, QUOTE_FUNNEL, REVENUE_BY_MONTH } from './reportsDemo';

const pct = (a: number, b: number) => (a + b ? Math.round((a / (a + b)) * 100) : 0);

/** Horizontal bars sized against the largest value; the number sits at the end of the bar. */
function Bars({ rows, color }: { rows: { label: string; value: number; note?: string }[]; color: string }) {
  const { token } = theme.useToken();
  const max = Math.max(1, ...rows.map((r) => r.value));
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
  const won = BY_TEAM.reduce((s, t) => s + t.won, 0);
  const lost = BY_TEAM.reduce((s, t) => s + t.lost, 0);
  const wonValue = BY_TEAM.reduce((s, t) => s + t.value, 0);
  const forecast = FORECAST_BY_MONTH.reduce((s, m) => s + m.weighted, 0);
  const sent = QUOTE_FUNNEL[1].count;
  const accepted = QUOTE_FUNNEL[2].count;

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
          <Bars color={token.colorPrimary} rows={FORECAST_BY_MONTH.map((m) => ({ label: m.month, value: m.weighted, note: formatMinor(m.weighted) }))} />
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 12 }}>Valor das oportunidades abertas vezes a probabilidade, pela data de fechamento prevista.</div>
        </Panel>
        <Panel title="Receita por mês">
          <Bars color={token.colorSuccess} rows={MONTHS.map((m, i) => ({ label: m, value: REVENUE_BY_MONTH[i], note: formatMinor(REVENUE_BY_MONTH[i]) }))} />
        </Panel>
        <Panel title="Do orçamento ao pedido">
          <Bars color={token.colorPrimary} rows={QUOTE_FUNNEL.map((q) => ({ label: q.label, value: q.count }))} />
        </Panel>
      </div>
      <Panel title="Desempenho por equipe" padded={false} style={{ overflow: 'hidden' }}>
        <Table
          size="middle"
          pagination={false}
          scroll={{ x: 560 }}
          rowKey="team"
          dataSource={BY_TEAM}
          columns={[
            { title: 'Equipe', dataIndex: 'team' },
            { title: 'Ganhas', dataIndex: 'won', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Perdidas', dataIndex: 'lost', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Vitória', key: 'rate', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => `${pct(r.won, r.lost)}%` },
            { title: 'Ciclo médio', dataIndex: 'cycle_days', align: 'right', onCell: () => ({ style: tabularNums }), render: (d: number) => `${d} dias` },
            { title: 'Valor ganho', dataIndex: 'value', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
          ]}
        />
      </Panel>
      <Panel title="Resultado por origem" padded={false} style={{ overflow: 'hidden' }}>
        <Table
          size="middle"
          pagination={false}
          scroll={{ x: 420 }}
          rowKey="source"
          dataSource={BY_SOURCE}
          columns={[
            { title: 'Origem', dataIndex: 'source' },
            { title: 'Ganhas', dataIndex: 'won', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Perdidas', dataIndex: 'lost', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: 'Vitória', key: 'rate', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => `${pct(r.won, r.lost)}%` },
          ]}
        />
      </Panel>
    </div>
  );
}
