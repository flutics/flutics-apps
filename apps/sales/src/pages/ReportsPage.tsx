import { t } from '../i18n';
import { useState } from 'react';
import { Alert, Button, Input, InputNumber, Popconfirm, Select, Table, theme } from 'antd';
import { Metric, action, toast, useQuery } from '@flutics/sdk';
import { useRefetchOnChange, localized } from '../flutics-ui';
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

type ProfitRow = Record<'product_code' | 'state' | 'revenue' | 'cogs' | 'freight' | 'taxes' | 'gross_profit' | 'machine_costs' | 'operating_profit', string | number>;
const PROFIT_KEYS = ['revenue', 'cogs', 'freight', 'taxes', 'gross_profit', 'machine_costs', 'operating_profit'] as const;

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
      title={t('Profit by product and state')}
      padded={false}
      style={{ overflow: 'hidden' }}
    >
      {profitQ.error ? (
        <Alert type="warning" showIcon style={{ margin: 16 }} message={t('Profit by product and state belongs to the financial sector.')} description={profitQ.error.message} />
      ) : (
        <>
          {profitQ.data?.truncated && <Alert type="warning" showIcon style={{ margin: 16 }} message={t('Truncated result: The totals below are incomplete.')} />}
          <div style={{ display: 'flex', gap: 32, padding: '12px 16px', flexWrap: 'wrap' }}>
            <Metric metric="order_count" label={t('Orders in the month')} time={thisMonth} />
            <Metric metric="new_customers" label={t('New customers in the month')} time={thisMonth} />
          </div>
          <Table
            loading={profitQ.loading}
            size="middle"
            pagination={false}
            scroll={{ x: 980 }}
            rowKey="key"
            dataSource={rows}
            columns={[
              { title: t('Product'), dataIndex: 'product_code' },
              { title: t('State'), dataIndex: 'state' },
              { title: t('Revenue'), dataIndex: 'revenue', ...money, render: fmt },
              { title: t('Cost (COGS)'), dataIndex: 'cogs', ...money, render: fmt },
              { title: t('Shipping'), dataIndex: 'freight', ...money, render: fmt },
              { title: t('Taxes'), dataIndex: 'taxes', ...money, render: fmt },
              { title: t('Gross profit'), dataIndex: 'gross_profit', ...money, render: fmt },
              { title: t('Margin'), key: 'margin', ...money, render: (_: unknown, r) => (Number(r.revenue) ? `${Math.round((Number(r.gross_profit) / Number(r.revenue)) * 100)}%` : '–') },
              { title: t('Machine'), dataIndex: 'machine_costs', ...money, render: fmt },
              { title: t('Operating profit'), dataIndex: 'operating_profit', ...money, render: fmt },
            ]}
            summary={() => (
              <Table.Summary.Row>
                <Table.Summary.Cell index={0} colSpan={2}>Total</Table.Summary.Cell>
                {['revenue', 'cogs', 'freight', 'taxes', 'gross_profit'].map((k, i) => (
                  <Table.Summary.Cell key={k} index={i + 2} align="right">{formatMinor(sum(k))}</Table.Summary.Cell>
                ))}
                <Table.Summary.Cell index={7} align="right">{sum('revenue') ? `${Math.round((sum('gross_profit') / sum('revenue')) * 100)}%` : '–'}</Table.Summary.Cell>
                <Table.Summary.Cell index={8} align="right">{formatMinor(sum('machine_costs'))}</Table.Summary.Cell>
                <Table.Summary.Cell index={9} align="right">{formatMinor(sum('operating_profit'))}</Table.Summary.Cell>
              </Table.Summary.Row>
            )}
          />
          <div style={{ fontSize: 12, padding: '8px 16px 12px' }}>
            {t('Last 12 months; sales and margin update every 30 minutes; Fixed and general costs are automatically prorated only in the current and previous months (for another month, use Recalculate in Fixed costs and apportionment). Apportionment by revenue. Labor enters gross profit; machine and indirect production cost of completed orders, fixed and general, in operating profit.')}
          </div>
        </>
      )}
    </Panel>
  );
}

type FixedCost = { id: string; kind: 'fixed' | 'overhead'; label: string | null; amount_minor: number };
const KIND_LABEL = localized({ fixed: 'Fixed', overhead: 'General' });

/** Fixed costs and overhead per month, and the button that re-spreads costs for any month (the schedule only covers the current and previous one). */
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
    const ok = await run(() => action('save_fixed_cost', { id: crypto.randomUUID(), period, kind, label: label.trim(), amount_minor: Math.round(amount * 100) }), t('Posted cost.'), t('The cost could not be posted.'));
    if (ok) {
      setLabel('');
      setAmount(null);
      await costsQ.refetch();
    }
  };
  const recompute = () => run(() => action('metrics.cost_run', { period }), t('Allocation for {{month}}/{{year}} recalculated.', { month: monthLabel(period), year: period.slice(0, 4) }), t('It was not possible to recalculate the apportionment.'));
  return (
    <Panel title={t('Fixed costs and allocation')} padded={false} style={{ overflow: 'hidden' }}>
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', padding: 16 }}>
        <Select aria-label={t('Month')} style={{ width: 140 }} value={period} onChange={setPeriod} options={months} />
        {canManage && (
          <Popconfirm title={t('Recalculate fixed and general costs for this month?')} description={t('Replaces the already recorded apportionment for the month.')} okText={t('Recalculate')} cancelText={t('Back')} onConfirm={recompute}>
            <Button loading={busy}>{t('Recalculate apportionment')}</Button>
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
        locale={{ emptyText: costsQ.error ? t('Fixed costs are finance.') : t('No costs released this month.') }}
        columns={[
          { title: t('Type'), dataIndex: 'kind', render: (k: FixedCost['kind']) => (KIND_LABEL as Record<string, string>)[k] ?? k },
          { title: t('Category'), dataIndex: 'label' },
          { title: t('Amount'), dataIndex: 'amount_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(Number(v)) },
        ]}
      />
      {canManage && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', padding: 16 }}>
          <Select aria-label={t('Type')} style={{ width: 120 }} value={kind} onChange={setKind} options={[{ value: 'fixed', label: t('Fixed') }, { value: 'overhead', label: t('General') }]} />
          <Input aria-label={t('Category')} placeholder={t('Category (rent, accountant...)')} maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} style={{ width: 240 }} />
          <InputNumber min={0} aria-label={t('Monthly value in reais')} placeholder={t('Value (R$)')} value={amount} onChange={setAmount} style={{ width: 160 }} />
          <Button type="primary" loading={busy} disabled={amount == null || !label.trim()} onClick={add}>{t('Post cost')}</Button>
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
      toast(t('Goal saved.'), 'success');
      setAmount(null);
      await Promise.all([attainQ.refetch(), ownersQ.refetch()]);
    } catch (e) {
      toast(e instanceof Error ? e.message : t('Unable to save goal.'), 'error');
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
      toast(t('Commission saved.'), 'success');
      setRate(null);
      await commissionQ.refetch();
    } catch (e) {
      toast(e instanceof Error ? e.message : t('The commission could not be saved.'), 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Panel title={t('Goals and commissions for the month')} padded={false} style={{ overflow: 'hidden' }}>
      <Table
        loading={attainQ.loading}
        size="middle"
        pagination={false}
        scroll={{ x: 520 }}
        rowKey="owner"
        dataSource={attainQ.rows}
        locale={{ emptyText: t('No goals set for this month.') }}
        columns={[
          { title: t('Salesperson'), dataIndex: 'owner_name' },
          { title: t('Goal'), dataIndex: 'target_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => (Number(v) ? formatMinor(Number(v)) : '—') },
          { title: t('Won'), dataIndex: 'won_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(Number(v)) },
          { title: t('Paid in the month'), key: 'paid', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r: Attain) => (commissionOf(r.owner) ? formatMinor(Number(commissionOf(r.owner)?.paid_minor)) : '—') },
          { title: t('Commission'), key: 'commission', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r: Attain) => { const c = commissionOf(r.owner); return c ? `${formatMinor(Number(c.commission_minor))} (${Number(c.rate_bp) / 100}%)` : '—'; } },
          { title: t('Reached'), key: 'pct', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => (Number(r.target_minor) ? `${Math.round((Number(r.won_minor) / Number(r.target_minor)) * 100)}%` : '—') },
        ]}
      />
      {canSet && (
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', padding: 16 }}>
          <Select style={{ minWidth: 200 }} placeholder={t('Salesperson')} value={owner} onChange={setOwner} options={ownersQ.rows.map((u) => ({ value: u.id, label: u.name }))} />
          <InputNumber min={0} aria-label={t('Goal of the month in reais')} placeholder={t('Goal (R$)')} value={amount} onChange={setAmount} style={{ width: 160 }} />
          <Button type="primary" loading={busy} disabled={!owner || amount == null} onClick={save}>{t('Save goal')}</Button>
          <InputNumber min={0} max={100} precision={2} decimalSeparator="," aria-label={t('Commission in percentage')} placeholder={t('Commission (%)')} value={rate} onChange={setRate} style={{ width: 160 }} />
          <Button loading={busy} disabled={!owner || rate == null} onClick={saveRate}>{t('Save commission')}</Button>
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
  if (rows.length === 0) return <div style={{ fontSize: 13, color: token.colorTextTertiary }}>{t('No data for the period.')}</div>;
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
  const fallback = [forecastQ, revenueQ, funnelQ, ownerQ, sourceQ].map((q) => queryFallback(q, t('Reports'))).find(Boolean);
  if (fallback) return fallback;
  const forecastRows = forecastQ.rows;
  const revenueRows = revenueQ.rows;
  const byOwner = ownerQ.rows;
  const bySource = sourceQ.rows;
  const funnel = funnelQ.rows[0] ?? { created: 0, sent: 0, accepted: 0, ordered: 0 };
  const quoteFunnel = [
    { label: t('Created'), count: Number(funnel.created) },
    { label: t('Sent'), count: Number(funnel.sent) },
    { label: t('Accepted'), count: Number(funnel.accepted) },
    { label: t('They became a request'), count: Number(funnel.ordered) },
  ];
  const won = byOwner.reduce((s, t) => s + Number(t.won), 0);
  const lost = byOwner.reduce((s, t) => s + Number(t.lost), 0);
  const wonValue = byOwner.reduce((s, t) => s + Number(t.won_minor), 0);
  const forecast = forecastRows.reduce((s, m) => s + Number(m.weighted_minor), 0);
  const sent = Number(funnel.sent);
  const accepted = Number(funnel.accepted);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader title={t('Reports')} subtitle={t('Forecast for the next four months; revenue and performance of the last six.')} />
      <MetricStrip
        items={[
          { label: t('Weighted forecast (4 months)'), value: formatMinor(forecast) },
          { label: t('Earnings in 6 months'), value: formatMinor(wonValue), emphasize: 'success' },
          { label: t('Win Rate'), value: `${pct(won, lost)}%` },
          { label: t('Accepted quotes'), value: `${pct(accepted, sent - accepted)}%` },
        ]}
      />
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fit, minmax(min(340px, 100%), 1fr))' }}>
        <Panel title={t('Forecast by closing month')}>
          <Bars color={token.colorPrimary} rows={forecastRows.map((m) => ({ label: monthLabel(m.month), value: Number(m.weighted_minor), note: formatMinor(Number(m.weighted_minor)) }))} />
          <div style={{ fontSize: 12, color: token.colorTextTertiary, marginTop: 12 }}>{t('Value of open opportunities times the probability, by the expected closing date.')}</div>
        </Panel>
        <Panel title={t('Revenue per month')}>
          <Bars color={token.colorSuccess} rows={revenueRows.map((m) => ({ label: monthLabel(m.month), value: Number(m.revenue_minor), note: formatMinor(Number(m.revenue_minor)) }))} />
        </Panel>
        <Panel title={t('From quote to order')}>
          <Bars color={token.colorPrimary} rows={quoteFunnel.map((q) => ({ label: q.label, value: q.count }))} />
        </Panel>
      </div>
      <TargetsPanel />
      <ProfitPanel />
      <CostsPanel />
      <Panel title={t('Performance by salesperson')} padded={false} style={{ overflow: 'hidden' }}>
        <Table
          loading={loading}
          size="middle"
          pagination={false}
          scroll={{ x: 560 }}
          rowKey="owner_name"
          dataSource={byOwner}
          columns={[
            { title: t('Salesperson'), dataIndex: 'owner_name' },
            { title: t('Won'), dataIndex: 'won', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: t('Lost'), dataIndex: 'lost', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: t('Win rate'), key: 'rate', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => `${pct(Number(r.won), Number(r.lost))}%` },
            { title: t('Average cycle'), dataIndex: 'cycle_days', align: 'right', onCell: () => ({ style: tabularNums }), render: (d: number) => t('{{n}} days', { n: d }) },
            { title: t('Earned value'), dataIndex: 'won_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(Number(v)) },
          ]}
        />
      </Panel>
      <Panel title={t('Result by origin')} padded={false} style={{ overflow: 'hidden' }}>
        <Table
          loading={loading}
          size="middle"
          pagination={false}
          scroll={{ x: 420 }}
          rowKey="source"
          dataSource={bySource}
          columns={[
            { title: t('Source'), dataIndex: 'source', render: (v: string) => SOURCE_LABEL[v] ?? v },
            { title: t('Won'), dataIndex: 'won', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: t('Lost'), dataIndex: 'lost', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: t('Win rate'), key: 'rate', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => `${pct(Number(r.won), Number(r.lost))}%` },
          ]}
        />
      </Panel>
    </div>
  );
}
