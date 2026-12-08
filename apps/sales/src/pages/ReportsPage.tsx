import { useState } from 'react';
import { Alert, Button, Input, InputNumber, Popconfirm, Select, Table, theme } from 'antd';
import { Metric, action, toast, useQuery } from '@flutics/sdk';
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

type ProfitRow = Record<'product_code' | 'state' | 'revenue' | 'cogs' | 'freight' | 'taxes' | 'gross_profit' | 'cac_spend' | 'contribution_profit' | 'machine_costs' | 'operating_profit', string | number>;
const PROFIT_KEYS = ['revenue', 'cogs', 'freight', 'taxes', 'gross_profit', 'cac_spend', 'contribution_profit', 'machine_costs', 'operating_profit'] as const;

/** First day of the month `offset` months from now, as YYYY-MM-DD. */
function monthStart(offset: number) {
  const m = new Date(new Date().getFullYear(), new Date().getMonth() + offset, 1);
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-01`;
}

/** Profit per product per state from the governed metrics (manifest `semantic:`); the API returns one row per month, summed here. */
function ProfitPanel() {
  const time = { from: monthStart(-11), to: monthStart(1), grain: 'month' as const }; // last 12 whole months, half-open
  const thisMonth = { from: monthStart(0), to: monthStart(1), grain: 'month' as const };
  const profitQ = useQuery<ProfitRow>('metrics.query', { metrics: [...PROFIT_KEYS], group_by: ['product_code', 'state'], time, limit: 5000 });
  const byKey = new Map<string, Record<string, number | string>>();
  for (const r of profitQ.rows) {
    const key = `${r.product_code}|${r.state}`;
    const acc = byKey.get(key) ?? { key, product_code: r.product_code, state: r.state };
    for (const k of PROFIT_KEYS) acc[k] = Number(acc[k] ?? 0) + Number(r[k] ?? 0);
    byKey.set(key, acc);
  }
  const rows = [...byKey.values()].sort((a, b) => Number(b.operating_profit) - Number(a.operating_profit));
  const sum = (k: string) => rows.reduce((s, r) => s + Number(r[k] ?? 0), 0);
  const money = { align: 'right' as const, onCell: () => ({ style: tabularNums }) };
  const fmt = (v: number) => formatMinor(Number(v));
  return (
    <Panel
      title="Lucro por produto e estado"
      padded={false}
      style={{ overflow: 'hidden' }}
    >
      {profitQ.error ? (
        <Alert type="warning" showIcon style={{ margin: 16 }} message="O lucro por produto e estado é do financeiro." description={profitQ.error.message} />
      ) : (
        <>
          {profitQ.data?.truncated && <Alert type="warning" showIcon style={{ margin: 16 }} message="Resultado truncado: os totais abaixo estão incompletos." />}
          <div style={{ display: 'flex', gap: 32, padding: '12px 16px', flexWrap: 'wrap' }}>
            <Metric metric="order_count" label="Pedidos no mês" time={thisMonth} />
            <Metric metric="new_customers" label="Clientes novos no mês" time={thisMonth} />
          </div>
          <Table
            loading={profitQ.loading}
            size="middle"
            pagination={false}
            scroll={{ x: 1180 }}
            rowKey="key"
            dataSource={rows}
            columns={[
              { title: 'Produto', dataIndex: 'product_code' },
              { title: 'Estado', dataIndex: 'state' },
              { title: 'Receita', dataIndex: 'revenue', ...money, render: fmt },
              { title: 'Custo (COGS)', dataIndex: 'cogs', ...money, render: fmt },
              { title: 'Frete', dataIndex: 'freight', ...money, render: fmt },
              { title: 'Impostos', dataIndex: 'taxes', ...money, render: fmt },
              { title: 'Lucro bruto', dataIndex: 'gross_profit', ...money, render: fmt },
              { title: 'Margem', key: 'margin', ...money, render: (_: unknown, r) => (Number(r.revenue) ? `${Math.round((Number(r.gross_profit) / Number(r.revenue)) * 100)}%` : '–') },
              { title: 'CAC rateado', dataIndex: 'cac_spend', ...money, render: fmt },
              { title: 'Lucro de contribuição', dataIndex: 'contribution_profit', ...money, render: fmt },
              { title: 'Máquina', dataIndex: 'machine_costs', ...money, render: fmt },
              { title: 'Lucro operacional', dataIndex: 'operating_profit', ...money, render: fmt },
            ]}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell>
                {['revenue', 'cogs', 'freight', 'taxes', 'gross_profit'].map((k, i) => (
                  <Table.Summary.Cell key={k} index={i + 2} align="right">{formatMinor(sum(k))}</Table.Summary.Cell>
                ))}
                <Table.Summary.Cell index={7} align="right">{sum('revenue') ? `${Math.round((sum('gross_profit') / sum('revenue')) * 100)}%` : '–'}</Table.Summary.Cell>
                <Table.Summary.Cell index={8} align="right">{formatMinor(sum('cac_spend'))}</Table.Summary.Cell>
                <Table.Summary.Cell index={9} align="right">{formatMinor(sum('contribution_profit'))}</Table.Summary.Cell>
                <Table.Summary.Cell index={10} align="right">{formatMinor(sum('machine_costs'))}</Table.Summary.Cell>
                <Table.Summary.Cell index={11} align="right">{formatMinor(sum('operating_profit'))}</Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
          <div style={{ fontSize: 12, padding: '8px 16px 12px' }}>
            Últimos 12 meses; vendas e margem atualizam a cada 30 minutos, CAC e custos fixos são rateados automaticamente só no mês atual e no anterior (para outro mês, use Recalcular em Custos fixos e rateio). Rateio pela receita. Mão de obra entra no lucro bruto; máquina e custo indireto de produção das ordens concluídas, fixos e gerais, no lucro operacional.
          </div>
        </>
      )}
    </Panel>
  );
}

type FixedCost = { id: string; kind: 'fixed' | 'overhead'; label: string | null; amount_minor: number };
const KIND_LABEL = { fixed: 'Fixo', overhead: 'Geral' } as const;

/** Fixed costs and overhead per month, and the button that re-spreads CAC and costs for any month (the schedule only covers the current and previous one). */
function CostsPanel() {
  const [period, setPeriod] = useState(monthStart(-1));
  const canQ = useQuery<{ allowed: boolean }>('can_manage_costs');
  const costsQ = useQuery<FixedCost>('fixed_costs_month', { period });
  const [kind, setKind] = useState<'fixed' | 'overhead'>('fixed');
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const canManage = Boolean(canQ.rows[0]?.allowed);
  const months = Array.from({ length: 24 }, (_, i) => monthStart(-i)).map((m) => ({ value: m, label: `${monthLabel(m)}/${m.slice(0, 4)}` }));
  const run = async (fn: () => Promise<unknown>, done: string, fail: string) => {
    setBusy(true);
    try {
      await fn();
      toast(done, 'success');
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : fail, 'error');
      return false;
    } finally {
      setBusy(false);
    }
  };
  const add = async () => {
    if (amount == null || !label.trim()) return;
    const ok = await run(() => action('save_fixed_cost', { id: crypto.randomUUID(), period, kind, label: label.trim(), amount_minor: Math.round(amount * 100) }), 'Custo lançado.', 'Não foi possível lançar o custo.');
    if (ok) {
      setLabel('');
      setAmount(null);
      await costsQ.refetch();
    }
  };
  const recompute = () => run(() => action('metrics.cost_run', { period }), `Rateio de ${monthLabel(period)}/${period.slice(0, 4)} recalculado.`, 'Não foi possível recalcular o rateio.');
  return (
    <Panel title="Custos fixos e rateio" padded={false} style={{ overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', padding: 16 }}>
        <Select aria-label="Mês" style={{ width: 140 }} value={period} onChange={setPeriod} options={months} />
        {canManage && (
          <Popconfirm title="Recalcular CAC, custos fixos e gerais deste mês?" description="Substitui o rateio já gravado do mês." okText="Recalcular" cancelText="Voltar" onConfirm={recompute}>
            <Button loading={busy}>Recalcular rateio</Button>
          </Popconfirm>
        )}
      </div>
      <Table
        loading={costsQ.loading}
        size="middle"
        pagination={false}
        scroll={{ x: 420 }}
        rowKey="id"
        dataSource={costsQ.rows}
        locale={{ emptyText: costsQ.error ? 'Custos fixos são do financeiro.' : 'Nenhum custo lançado neste mês.' }}
        columns={[
          { title: 'Tipo', dataIndex: 'kind', render: (k: FixedCost['kind']) => KIND_LABEL[k] ?? k },
          { title: 'Categoria', dataIndex: 'label' },
          { title: 'Valor', dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(Number(v)) },
        ]}
      />
      {canManage && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', padding: 16 }}>
          <Select aria-label="Tipo" style={{ width: 120 }} value={kind} onChange={setKind} options={[{ value: 'fixed', label: 'Fixo' }, { value: 'overhead', label: 'Geral' }]} />
          <Input aria-label="Categoria" placeholder="Categoria (aluguel, contador...)" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} style={{ width: 240 }} />
          <InputNumber min={0} aria-label="Valor mensal em reais" placeholder="Valor (R$)" value={amount} onChange={setAmount} style={{ width: 160 }} />
          <Button type="primary" loading={busy} disabled={amount == null || !label.trim()} onClick={add}>Lançar custo</Button>
        </div>
      )}
    </Panel>
  );
}

type Commission = { owner: string; rate_id: string; rate_bp: number; paid_minor: number; commission_minor: number };
type Attain = { owner: string; owner_name: string; month: string; target_id: string | null; target_minor: number; won_minor: number };

/** Monthly target per salesperson against deals won this month; managers set the targets. */
function TargetsPanel() {
  const attainQ = useQuery<Attain>('target_attainment', {});
  const ownersQ = useQuery<{ id: string; name: string }>('target_owners');
  const commissionQ = useQuery<Commission>('commission_month', {});
  const [rate, setRate] = useState<number | null>(null);
  const canQ = useQuery<{ allowed: boolean }>('can_set_targets'); // save_target and save_commission_rate require sales-manager
  const [owner, setOwner] = useState<string>();
  const [amount, setAmount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const canSet = Boolean(canQ.rows[0]?.allowed);
  const save = async () => {
    if (!owner || amount == null) return;
    setBusy(true);
    try {
      // The month's existing target keeps its id, so saving again changes it instead of adding a second one.
      const existing = attainQ.rows.find((r) => r.owner === owner)?.target_id;
      await action('save_target', { id: existing ?? crypto.randomUUID(), owner, period: monthStart(0), amount_minor: Math.round(amount * 100) });
      toast('Meta salva.', 'success');
      setAmount(null);
      await Promise.all([attainQ.refetch(), ownersQ.refetch()]);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível salvar a meta.', 'error');
    } finally {
      setBusy(false);
    }
  };
  const commissionOf = (ownerId: string) => commissionQ.rows.find((c) => c.owner === ownerId);
  const saveRate = async () => {
    if (!owner || rate == null) return;
    setBusy(true);
    try {
      await action('save_commission_rate', { id: commissionOf(owner)?.rate_id ?? crypto.randomUUID(), owner, rate_bp: Math.round(rate * 100) });
      toast('Comissão salva.', 'success');
      setRate(null);
      await commissionQ.refetch();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Não foi possível salvar a comissão.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title="Metas e comissões do mês" padded={false} style={{ overflow: 'hidden' }}>
      <Table
        loading={attainQ.loading}
        size="middle"
        pagination={false}
        scroll={{ x: 520 }}
        rowKey="owner"
        dataSource={attainQ.rows}
        locale={{ emptyText: 'Nenhuma meta definida para este mês.' }}
        columns={[
          { title: 'Vendedor', dataIndex: 'owner_name' },
          { title: 'Meta', dataIndex: 'target_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => (Number(v) ? formatMinor(Number(v)) : '—') },
          { title: 'Ganho', dataIndex: 'won_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(Number(v)) },
          { title: 'Pago no mês', key: 'paid', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r: Attain) => (commissionOf(r.owner) ? formatMinor(Number(commissionOf(r.owner)?.paid_minor)) : '—') },
          { title: 'Comissão', key: 'commission', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r: Attain) => { const c = commissionOf(r.owner); return c ? `${formatMinor(Number(c.commission_minor))} (${Number(c.rate_bp) / 100}%)` : '—'; } },
          { title: 'Atingido', key: 'pct', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => (Number(r.target_minor) ? `${Math.round((Number(r.won_minor) / Number(r.target_minor)) * 100)}%` : '—') },
        ]}
      />
      {canSet && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', padding: 16 }}>
          <Select style={{ minWidth: 200 }} placeholder="Vendedor" value={owner} onChange={setOwner} options={ownersQ.rows.map((u) => ({ value: u.id, label: u.name }))} />
          <InputNumber min={0} aria-label="Meta do mês em reais" placeholder="Meta (R$)" value={amount} onChange={setAmount} style={{ width: 160 }} />
          <Button type="primary" loading={busy} disabled={!owner || amount == null} onClick={save}>Salvar meta</Button>
          <InputNumber min={0} max={100} precision={2} decimalSeparator="," aria-label="Comissão em porcentagem" placeholder="Comissão (%)" value={rate} onChange={setRate} style={{ width: 160 }} />
          <Button loading={busy} disabled={!owner || rate == null} onClick={saveRate}>Salvar comissão</Button>
        </div>
      )}
    </Panel>
  );
}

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
      <TargetsPanel />
      <ProfitPanel />
      <CostsPanel />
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
