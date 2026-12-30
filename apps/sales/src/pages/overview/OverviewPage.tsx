import { t } from '../../i18n';
import { useMemo, useState } from 'react';
import { Alert, Segmented, Table, theme } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../../flutics-ui';
import { MetricStrip } from '../../components/MetricStrip';
import { ListSegmentTabs } from '../../components/ListSegmentTabs';
import { EmptyState, PageHeader, Panel, queryFallback } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { formatDateShort } from '../../utils/labels';
import { STAGES, orderMoney, orderProgress, ordersAtStage, profitByProduct, toOrders, type OverviewOrder, type OverviewRow, type StageKey } from './model';
import { Rail } from './Rail';

const ORDER_LIMIT = 200; // query maximum
export const pctText = (m: number | null) => (m == null ? '—' : `${(m * 100).toFixed(1).replace('.', ',')}%`);

export function MarginCell({ profit, margin, unknown }: { profit: number; margin: number | null; unknown?: boolean }) {
  const { token } = theme.useToken();
  const color = margin == null ? undefined : margin < 0.15 ? token.colorError : margin < 0.3 ? token.colorWarning : token.colorSuccess;
  return (
    <div style={{ textAlign: 'right', ...tabularNums }}>
      <div style={{ fontWeight: 600 }}>{formatMinor(profit)}</div>
      <div style={{ fontSize: 12, color }}>{unknown ? t('incomplete cost') : pctText(margin)}</div>
    </div>
  );
}

export function OverviewPage() {
  const { token } = theme.useToken();
  const [stage, setStage] = useState<StageKey | 'all'>('all');
  const [profitBy, setProfitBy] = useState<'order' | 'product'>('order');
  const result = useQuery<OverviewRow>('order_overview', { limit: ORDER_LIMIT });
  useRefetchOnChange(result);
  const orders = useMemo(() => toOrders(result.rows), [result.rows]);
  const rows = useMemo(() => ordersAtStage(orders, stage), [orders, stage]);
  const fallback = queryFallback(result, t('Tracking'));
  if (fallback) return fallback;
  const tabs = [{ key: 'all', label: `${t('All')} · ${orders.length}` }, ...STAGES.map((s) => ({ key: s.key, label: `${s.label} · ${ordersAtStage(orders, s.key).length}` }))];
  const open = orders.filter((o) => orderProgress(o).delivered < 1);
  const total = orders.map(orderMoney);

  return (
    <>
      <PageHeader title={t('Tracking')} subtitle={t('Each order from sale to delivery, with the result of each item.')} />
      {orders.length >= ORDER_LIMIT && <Alert type="info" showIcon style={{ marginBottom: 16 }} message={t('Showing the {{n}} most recent orders. Totals and profit cover only these.', { n: ORDER_LIMIT })} />}
      <MetricStrip
        items={[
          { label: t('Orders in progress'), value: String(open.length) },
          { label: t('Awaiting delivery'), value: String(ordersAtStage(orders, 'awaiting').length) },
          { label: t('Revenue'), value: formatMinor(total.reduce((s, m) => s + m.revenue, 0)) },
          { label: t('Profit'), value: formatMinor(total.reduce((s, m) => s + m.profit, 0)), emphasize: 'success' },
        ]}
      />
      <div style={{ margin: '16px 0' }}>
        <ListSegmentTabs tabs={tabs} active={stage} onChange={(k) => setStage(k as StageKey | 'all')} />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <Table<OverviewOrder>
          loading={result.loading}
          size="middle"
          pagination={false}
          rowKey="id"
          dataSource={rows}
          scroll={{ x: 880 }}
          locale={{ emptyText: <EmptyState title={orders.length ? t('No requests at this stage') : t('No orders confirmed')} description={orders.length ? t('Choose another step to view orders.') : t('Orders appear here as soon as they are confirmed.')} /> }}
          columns={[
            {
              title: t('Order'),
              dataIndex: 'number',
              render: (n: string, o) => (
                <>
                  <Link to={`/acompanhamento/${o.id}`} style={{ fontWeight: 600 }}>{n}</Link>
                  <div style={{ fontSize: 12, color: token.colorTextTertiary }}>{o.customer}</div>
                </>
              ),
            },
            { title: t('Progress'), key: 'rail', width: 300, render: (_: unknown, o) => <Rail value={orderProgress(o)} /> },
            { title: t('Items'), key: 'n', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, o) => o.lines.length },
            { title: t('Promised'), dataIndex: 'promised_date', render: (d: string | null) => formatDateShort(d) },
            { title: t('Revenue'), key: 'rev', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, o) => formatMinor(orderMoney(o).revenue) },
            { title: t('Profit'), key: 'profit', align: 'right', render: (_: unknown, o) => { const m = orderMoney(o); return <MarginCell profit={m.profit} margin={m.margin} unknown={m.missingCost > 0} />; } },
          ]}
        />
      </Panel>

      <div style={{ margin: '24px 0 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{t('Profit')}</h2>
        <Segmented aria-label={t('Group profit')} value={profitBy} onChange={(v) => setProfitBy(v as 'order' | 'product')} options={[{ value: 'order', label: t('By order') }, { value: 'product', label: t('By product') }]} />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {profitBy === 'order' ? <ProfitByOrder orders={orders} /> : <ProfitByProduct orders={orders} />}
      </Panel>
    </>
  );
}

const money = (key: 'revenue' | 'cogs' | 'delivery' | 'taxes') => (_: unknown, m: Record<typeof key, number>) => formatMinor(m[key]);

function ProfitByOrder({ orders }: { orders: OverviewOrder[] }) {
  const data = orders.map((o) => ({ o, m: orderMoney(o) })).sort((a, b) => b.m.profit - a.m.profit);
  return (
    <Table
      size="middle"
      pagination={false}
      rowKey={(r) => r.o.id}
      dataSource={data}
      scroll={{ x: 820 }}
      columns={[
        { title: t('Order'), key: 'o', render: (_: unknown, r) => <Link to={`/acompanhamento/${r.o.id}`}>{r.o.number}</Link> },
        ...(['revenue', 'cogs', 'delivery', 'taxes'] as const).map((k) => ({ title: { revenue: t('Revenue'), cogs: t('Cost'), delivery: t('Delivery'), taxes: t('Taxes') }[k], key: k, align: 'right' as const, onCell: () => ({ style: tabularNums }), render: (_: unknown, r: (typeof data)[number]) => money(k)(_, r.m) })),
        { title: t('Profit'), key: 'p', align: 'right', render: (_: unknown, r) => <MarginCell profit={r.m.profit} margin={r.m.margin} unknown={r.m.missingCost > 0} /> },
      ]}
    />
  );
}

function ProfitByProduct({ orders }: { orders: OverviewOrder[] }) {
  const data = profitByProduct(orders);
  return (
    <Table
      size="middle"
      pagination={false}
      rowKey="code"
      dataSource={data}
      scroll={{ x: 820 }}
      columns={[
        { title: t('Product'), key: 'p', render: (_: unknown, r) => (<><div style={{ fontWeight: 600 }}>{r.name}</div><div style={{ fontSize: 12, opacity: 0.6 }}>{r.code}</div></>) },
        { title: t('Qty.'), dataIndex: 'qty', align: 'right', onCell: () => ({ style: tabularNums }) },
        ...(['revenue', 'cogs', 'delivery', 'taxes'] as const).map((k) => ({ title: { revenue: t('Revenue'), cogs: t('Cost'), delivery: t('Delivery'), taxes: t('Taxes') }[k], key: k, align: 'right' as const, onCell: () => ({ style: tabularNums }), render: (_: unknown, r: (typeof data)[number]) => money(k)(_, r) })),
        { title: t('Profit'), key: 'pr', align: 'right', render: (_: unknown, r) => <MarginCell profit={r.profit} margin={r.margin} unknown={r.missingCost > 0} /> },
      ]}
    />
  );
}
