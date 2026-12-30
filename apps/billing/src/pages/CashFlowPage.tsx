import { t } from '../i18n';
import { useMemo, useState, type CSSProperties } from 'react';
import { Alert, Button, Segmented, Table, theme } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { currentLocale, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import {
  AGING_BUCKETS,
  CASH_HORIZONS,
  CASH_HORIZON_LABELS,
  FORECAST_LABELS,
  FORECAST_WINDOWS,
  ITEMS_CSV_HEADER,
  SUMMARY_CSV_HEADER,
  buildForecast,
  forecastTotals,
  itemsCsvRows,
  partyAgingRows,
  summarize,
  summaryCsvRows,
  type AgingBucket,
  type CashAgingItem,
  type CashAgingSummary,
  type CashFlowSourceRow,
  type CashHorizon,
} from '../domain/cashAging';
import { exportCsv } from '../utils/exportCsv';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { AGING_LABELS, formatDatePt, todaySaoPaulo } from '../utils/labels';

const monthLabel = (iso: string) => {
  const d = new Date(`${String(iso).slice(0, 7)}-15T12:00:00`);
  return d.toLocaleDateString(currentLocale(), { month: 'short', year: 'numeric' });
};

const sideAmount = (summary: CashAgingSummary, buckets: readonly AgingBucket[], side: 'in' | 'out') =>
  buckets.reduce((total, bucket) => total + summary.aging[bucket][side].total_minor, 0);

export function CashFlowPage() {
  const { token } = theme.useToken();
  const flow = useQuery<CashFlowSourceRow>('cash_flow');
  const aging = useQuery<CashAgingItem>('cash_aging_items', { limit: 5000 });
  const [bucketFilter, setBucketFilter] = useState<AgingBucket | 'all'>('all');
  const [horizon, setHorizon] = useState<CashHorizon>(90);
  useRefetchOnChange(flow, aging);

  const today = todaySaoPaulo();
  const agingItems = useMemo(
    () =>
      aging.error
        ? []
        : aging.rows.map((r) => ({
            ...r,
            open_minor: Number(r.open_minor),
            due_date: String(r.due_date).slice(0, 10),
          })),
    [aging.error, aging.rows],
  );
  const agingSummary = useMemo(() => summarize(agingItems, today), [agingItems, today]);
  const drillRows = useMemo(() => partyAgingRows(agingItems, bucketFilter, today), [agingItems, bucketFilter, today]);
  const forecastRows = useMemo(() => buildForecast(flow.rows, today, horizon), [flow.rows, today, horizon]);
  const totals = useMemo(() => forecastTotals(forecastRows), [forecastRows]);
  const truncated = aging.rows.length >= 5000;
  const canExport = !aging.loading && agingItems.length > 0;
  const showAging = !aging.error;

  const fallback = queryFallback(flow, t('Cash flow'));
  if (fallback) return fallback;

  const money = (n: number) => formatMinor(n);
  const neg = (n: number): CSSProperties => ({ ...tabularNums, color: n < 0 ? '#c0392b' : undefined });
  const overdueBuckets = AGING_BUCKETS.filter((bucket) => bucket !== 'a_vencer');
  const toggleBucket = (bucket: AgingBucket) => setBucketFilter((current) => (current === bucket ? 'all' : bucket));
  const bucketRows = agingItems.length ? AGING_BUCKETS.map((bucket) => ({ bucket, ...agingSummary.aging[bucket] })) : [];

  return (
    <>
      <PageHeader
        title={t('Cash flow')}
        subtitle={t('Maturities of accounts receivable and payable, forecast and realized.')}
        extra={
          showAging ? (
            <>
              <Button
                icon={<DownloadOutlined />}
                disabled={!canExport}
                onClick={() => void exportCsv('fluxo-de-caixa-resumo.csv', [...SUMMARY_CSV_HEADER], summaryCsvRows(agingSummary))}
              >
                {t('Export summary')}
              </Button>
              <Button
                icon={<DownloadOutlined />}
                disabled={!canExport}
                onClick={() => void exportCsv('fluxo-de-caixa-itens.csv', [...ITEMS_CSV_HEADER], itemsCsvRows(agingItems, today))}
              >
                {t('Export items')}
              </Button>
            </>
          ) : undefined
        }
      />
      <MetricStrip
        items={[
          { label: t('Open receivable'), value: money(sideAmount(agingSummary, AGING_BUCKETS, 'in')), emphasize: 'success' },
          { label: t('Open payment'), value: money(sideAmount(agingSummary, AGING_BUCKETS, 'out')), emphasize: 'warning' },
          {
            label: t('Due to receive'),
            value: money(sideAmount(agingSummary, overdueBuckets, 'in')),
            emphasize: sideAmount(agingSummary, overdueBuckets, 'in') > 0 ? 'danger' : 'default',
          },
          {
            label: t('Due to pay'),
            value: money(sideAmount(agingSummary, overdueBuckets, 'out')),
            emphasize: sideAmount(agingSummary, overdueBuckets, 'out') > 0 ? 'danger' : 'default',
          },
        ]}
      />
      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        <Panel title={t('Cash forecast')} extra={
          <Segmented<CashHorizon>
            size="small"
            aria-label={t('Forecast horizon')}
            value={horizon}
            onChange={setHorizon}
            options={CASH_HORIZONS.map((days) => ({ value: days, label: CASH_HORIZON_LABELS[days] }))}
          />
        } padded={false} style={{ overflow: 'hidden' }}>
          <Table
            size="middle"
            pagination={false}
            dataSource={forecastRows}
            rowKey="month"
            scroll={{ x: 1060 }}
            locale={{ emptyText: <EmptyState title={t('No movement during the period')} /> }}
            summary={() =>
              forecastRows.length ? (
                <Table.Summary.Row>
                  <Table.Summary.Cell index={0}><strong>Total</strong></Table.Summary.Cell>
                  <Table.Summary.Cell index={1} align="right"><span style={tabularNums}>{money(totals.in_expected)}</span></Table.Summary.Cell>
                  <Table.Summary.Cell index={2} align="right"><span style={tabularNums}>{money(totals.in_actual)}</span></Table.Summary.Cell>
                  <Table.Summary.Cell index={3} align="right"><span style={tabularNums}>{money(totals.out_expected)}</span></Table.Summary.Cell>
                  <Table.Summary.Cell index={4} align="right"><span style={tabularNums}>{money(totals.out_actual)}</span></Table.Summary.Cell>
                  <Table.Summary.Cell index={5} align="right"><span style={neg(totals.expected_period)}>{money(totals.expected_period)}</span></Table.Summary.Cell>
                  <Table.Summary.Cell index={6} align="right"><span style={neg(totals.realized_period)}>{money(totals.realized_period)}</span></Table.Summary.Cell>
                  <Table.Summary.Cell index={7} align="right"><span style={neg(totals.expected_accum)}>{money(totals.expected_accum)}</span></Table.Summary.Cell>
                  <Table.Summary.Cell index={8} align="right"><span style={neg(totals.realized_accum)}>{money(totals.realized_accum)}</span></Table.Summary.Cell>
                </Table.Summary.Row>
              ) : null
            }
            columns={[
              { title: t('Month'), dataIndex: 'month', render: (m: string) => monthLabel(m) },
              {
                title: t('Entries'),
                children: [
                  { title: t('Forecast'), dataIndex: 'in_expected', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: t('Actual'), dataIndex: 'in_actual', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ],
              },
              {
                title: t('Outputs'),
                children: [
                  { title: t('Forecast'), dataIndex: 'out_expected', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: t('Actual'), dataIndex: 'out_actual', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ],
              },
              {
                title: t('Balance of the period'),
                children: [
                  { title: t('Forecast'), dataIndex: 'expected_period', align: 'right', onCell: (r) => ({ style: neg(r.expected_period) }), render: money },
                  { title: t('Actual'), dataIndex: 'realized_period', align: 'right', onCell: (r) => ({ style: neg(r.realized_period) }), render: money },
                ],
              },
              {
                title: t('Accumulated balance'),
                children: [
                  { title: t('Forecast'), dataIndex: 'expected_accum', align: 'right', onCell: (r) => ({ style: neg(r.expected_accum) }), render: money },
                  { title: t('Actual'), dataIndex: 'realized_accum', align: 'right', onCell: (r) => ({ style: neg(r.realized_accum) }), render: money },
                ],
              },
            ]}
          />
        </Panel>

        {showAging ? (
          <>
            <Panel title={t('Maturities (Aging)')} padded={false} style={{ overflow: 'hidden' }}>
              <Table
                size="middle"
                pagination={false}
                loading={aging.loading && !agingItems.length}
                scroll={{ x: 560 }}
                rowKey="bucket"
                dataSource={bucketRows}
                onRow={(row) => ({
                  onClick: () => toggleBucket(row.bucket),
                  style: { cursor: 'pointer', background: bucketFilter === row.bucket ? token.colorFillSecondary : undefined },
                })}
                locale={{ emptyText: <EmptyState title={t('No open due dates')} description={t('Installments and open accounts appear here after posting.')} /> }}
                columns={[
                  {
                    title: t('Bucket'),
                    dataIndex: 'bucket',
                    render: (bucket: AgingBucket) => (
                      <Button
                        type="link"
                        aria-pressed={bucketFilter === bucket}
                        style={{ padding: 0, height: 'auto', fontWeight: bucketFilter === bucket ? 600 : undefined }}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleBucket(bucket);
                        }}
                      >
                        {AGING_LABELS[bucket] ?? bucket}
                      </Button>
                    ),
                  },
                  { title: t('Receivable (count)'), dataIndex: ['in', 'count'], align: 'right', onCell: () => ({ style: tabularNums }) },
                  { title: t('Incoming'), dataIndex: ['in', 'total_minor'], align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: t('Payable (count)'), dataIndex: ['out', 'count'], align: 'right', onCell: () => ({ style: tabularNums }) },
                  { title: t('To pay'), dataIndex: ['out', 'total_minor'], align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ]}
              />
            </Panel>

            {truncated ? <Alert type="warning" showIcon message={t('More than 5,000 open items: due dates and forecast are incomplete.')} /> : null}

            <Panel
              title={t('By customer or supplier')}
              extra={
                bucketFilter !== 'all' ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Pill tone="info">{AGING_LABELS[bucketFilter]}</Pill>
                    <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setBucketFilter('all')}>
                      {t('See all')}
                    </Button>
                  </div>
                ) : undefined
              }
              padded={false}
              style={{ overflow: 'hidden' }}
            >
              <Table
                size="middle"
                pagination={false}
                loading={aging.loading && !agingItems.length}
                scroll={{ x: 640 }}
                rowKey={(row) => `${row.side}:${row.party}`}
                dataSource={drillRows}
                locale={{ emptyText: <EmptyState title={t('No values in this filter')} description={t('Choose another track or see all pending issues.')} /> }}
                columns={[
                  { title: t('Type'), dataIndex: 'side', render: (side: 'in' | 'out') => (side === 'in' ? t('Customer') : t('Supplier')) },
                  { title: t('Customer or supplier'), dataIndex: 'party' },
                  { title: t('Documents'), dataIndex: 'count', align: 'right', onCell: () => ({ style: tabularNums }) },
                  { title: t('Oldest maturity'), dataIndex: 'oldest_due', render: (d: string) => formatDatePt(d) },
                  { title: t('Days overdue'), dataIndex: 'days_overdue', align: 'right', onCell: () => ({ style: tabularNums }), render: (days: number) => (days > 0 ? days : '—') },
                  { title: t('Open balance'), dataIndex: 'total_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ]}
              />
            </Panel>

            <Panel title={t('Forecast by track')} padded={false} style={{ overflow: 'hidden' }}>
              <Table
                size="middle"
                pagination={false}
                loading={aging.loading && !agingItems.length}
                scroll={{ x: 420 }}
                rowKey="window"
                dataSource={agingItems.length ? FORECAST_WINDOWS.map((window) => ({ window, ...agingSummary.forecast[window] })) : []}
                locale={{ emptyText: <EmptyState title={t('Nothing due in the horizon')} description={t('No entries or exits planned in the next 90 days.')} /> }}
                columns={[
                  { title: t('Period'), dataIndex: 'window', render: (w: (typeof FORECAST_WINDOWS)[number]) => FORECAST_LABELS[w] },
                  { title: t('Incoming'), dataIndex: 'in_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: t('To pay'), dataIndex: 'out_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: t('Net'), dataIndex: 'net_minor', align: 'right', onCell: (r) => ({ style: neg(r.net_minor) }), render: money },
                ]}
              />
            </Panel>
          </>
        ) : null}
      </div>
      <p style={{ marginTop: 12, opacity: 0.65, fontSize: 13 }}>
        {t('Maturities sum open balances in BRL after payments and credit notes; voided or draft invoices and canceled or rejected accounts are excluded.')}
        {showAging ? ` ${t('Forecast uses installments and open accounts; actual uses payments and paid accounts.')}` : ` ${t('Cash basis, BRL only; requires finance access.')}`}
      </p>
    </>
  );
}
