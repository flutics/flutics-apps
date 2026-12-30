import { t } from '../../i18n';
import { Table, theme } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../../flutics-ui';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, queryFallback } from '../../components/ui';
import { formatMinor, tabularNums } from '../../utils/formatMoney';
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE, MAKE_POLICY_LABEL, formatDatePt, formatQty } from '../../utils/labels';
import { MarginCell, pctText } from './OverviewPage';
import { STAGES, currentStage, lineResults, lineStages, orderMoney, orderProgress, stageDate, toOrders, type LineResult, type OverviewRow } from './model';
import { Rail } from './Rail';
import { woLink } from '../production/model';

export function OverviewDetailPage({ orderId }: { orderId: string }) {
  const { token } = theme.useToken();
  const result = useQuery<OverviewRow>('order_overview', { order_id: orderId });
  useRefetchOnChange(result);
  const fallback = queryFallback(result, t('Order'));
  if (fallback) return fallback;
  const o = toOrders(result.rows)[0];
  if (!o) return <EmptyState title={t('Order not found')} description={t('It may have been removed.')} />;
  const m = orderMoney(o);
  const progress = orderProgress(o);
  const results = lineResults(o);
  const now = STAGES.find((s) => progress[s.key] < 1)?.key ?? null;

  return (
    <>
      <PageHeader
        back={{ to: '/acompanhamento', label: t('Tracking') }}
        title={o.number}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><Pill tone={ORDER_STATUS_TONE[o.status]}>{ORDER_STATUS_LABEL[o.status] ?? o.status}</Pill>{o.customer}</span>}
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel title={t('Steps')}>
          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 16 }}>
            {STAGES.map((s) => {
              const date = stageDate(o, s.key);
              const done = progress[s.key] >= 1;
              const partial = !done && progress[s.key] > 0;
              return (
                <li key={s.key} aria-current={s.key === now ? 'step' : undefined}>
                  <div style={{ height: 6, borderRadius: 6, background: token.colorFillSecondary, overflow: 'hidden', marginBottom: 8 }}>
                    <div style={{ width: `${progress[s.key] * 100}%`, height: '100%', background: done && s.key === 'delivered' ? token.colorSuccess : token.colorPrimary }} />
                  </div>
                  <div style={{ fontWeight: s.key === now ? 600 : 500, color: done || partial || s.key === now ? token.colorText : token.colorTextTertiary }}>{s.label}</div>
                  <div style={{ fontSize: 12, color: token.colorTextSecondary, ...tabularNums }}>
                    {date ? formatDatePt(date) : done ? t('Done') : partial ? t('{{done}} of {{total}} items', { done: Math.round(progress[s.key] * o.lines.length), total: o.lines.length }) : t('Pending')}
                  </div>
                </li>
              );
            })}
          </ol>
        </Panel>

        <Panel>
          <StatGrid min={140}>
            <Field label={t('Revenue')}>{formatMinor(m.revenue)}</Field>
            <Field label={t('Cost of items')}>{formatMinor(m.cogs)}</Field>
            <Field label={t('Delivery')}>{formatMinor(m.delivery)}</Field>
            <Field label={t('Taxes')}>{formatMinor(m.taxes)}</Field>
            <Field label={t('Profit')}>{formatMinor(m.profit)}</Field>
            <Field label={t('Margin')}>{pctText(m.margin)}</Field>
          </StatGrid>
          {m.missingCost > 0 && <div style={{ fontSize: 12, color: token.colorWarning }}>{m.missingCost} {m.missingCost === 1 ? t('item without registered cost') : t('items at no registered cost')}: {t('profit is overstated')}.</div>}
        </Panel>

        <Panel title={t('Items')} padded={false} style={{ overflow: 'hidden' }}>
          <Table<LineResult>
            size="middle"
            pagination={false}
            rowKey={(r) => r.line.id}
            dataSource={results}
            scroll={{ x: 1000 }}
            columns={[
              { title: 'Item', key: 'i', render: (_: unknown, r) => (<><div style={{ fontWeight: 600 }}>{r.line.product_name}</div><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{r.line.product_code} · {MAKE_POLICY_LABEL[r.line.make_policy]}</div></>) },
              { title: t('Progress'), key: 'r', width: 230, render: (_: unknown, r) => <Rail compact value={lineStages(r.line)} />, },
              { title: t('Stage'), key: 'cur', render: (_: unknown, r) => { const c = currentStage(r.line); if (!c) return <Pill tone="success">{t('Delivered')}</Pill>; const label = STAGES.find((s) => s.key === c)?.label; return c === 'production' && r.line.work_order_id ? <Link to={woLink(r.line.work_order_id)}>{label} · {r.line.work_order_number}</Link> : label; } },
              { title: t('Qty.'), key: 'q', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatQty(r.line.qty) },
              { title: t('Price'), key: 'p', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.line.unit_price_minor) },
              { title: t('Unit cost.'), key: 'c', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.line.unit_cost_minor) },
              { title: t('Unit margin.'), key: 'um', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.unitMargin) },
              { title: 'Total', key: 't', align: 'right', onCell: () => ({ style: tabularNums }), render: (_: unknown, r) => formatMinor(r.revenue) },
              { title: t('Profit'), key: 'pr', align: 'right', render: (_: unknown, r) => <MarginCell profit={r.profit} margin={r.margin} unknown={r.missingCost > 0} /> },
            ]}
          />
        </Panel>
      </div>
    </>
  );
}
