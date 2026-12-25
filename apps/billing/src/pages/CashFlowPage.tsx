import { useMemo, useState, type CSSProperties } from 'react';
import { Alert, Button, Segmented, Table, theme } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';
import { queryFallback, useRefetchOnChange } from '../flutics-ui';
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
  return d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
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

  const fallback = queryFallback(flow, 'Fluxo de caixa');
  if (fallback) return fallback;

  const money = (n: number) => formatMinor(n);
  const neg = (n: number): CSSProperties => ({ ...tabularNums, color: n < 0 ? '#c0392b' : undefined });
  const overdueBuckets = AGING_BUCKETS.filter((bucket) => bucket !== 'a_vencer');
  const toggleBucket = (bucket: AgingBucket) => setBucketFilter((current) => (current === bucket ? 'all' : bucket));
  const bucketRows = agingItems.length ? AGING_BUCKETS.map((bucket) => ({ bucket, ...agingSummary.aging[bucket] })) : [];

  return (
    <>
      <PageHeader
        title="Fluxo de caixa"
        subtitle="Vencimentos de contas a receber e a pagar, previsão e realizado."
        extra={
          showAging ? (
            <>
              <Button
                icon={<DownloadOutlined />}
                disabled={!canExport}
                onClick={() => void exportCsv('fluxo-de-caixa-resumo.csv', [...SUMMARY_CSV_HEADER], summaryCsvRows(agingSummary))}
              >
                Exportar resumo
              </Button>
              <Button
                icon={<DownloadOutlined />}
                disabled={!canExport}
                onClick={() => void exportCsv('fluxo-de-caixa-itens.csv', [...ITEMS_CSV_HEADER], itemsCsvRows(agingItems, today))}
              >
                Exportar itens
              </Button>
            </>
          ) : undefined
        }
      />
      <MetricStrip
        items={[
          { label: 'A receber em aberto', value: money(sideAmount(agingSummary, AGING_BUCKETS, 'in')), emphasize: 'success' },
          { label: 'A pagar em aberto', value: money(sideAmount(agingSummary, AGING_BUCKETS, 'out')), emphasize: 'warning' },
          {
            label: 'Vencido a receber',
            value: money(sideAmount(agingSummary, overdueBuckets, 'in')),
            emphasize: sideAmount(agingSummary, overdueBuckets, 'in') > 0 ? 'danger' : 'default',
          },
          {
            label: 'Vencido a pagar',
            value: money(sideAmount(agingSummary, overdueBuckets, 'out')),
            emphasize: sideAmount(agingSummary, overdueBuckets, 'out') > 0 ? 'danger' : 'default',
          },
        ]}
      />
      <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
        <Panel title="Previsão de caixa" extra={
          <Segmented<CashHorizon>
            size="small"
            aria-label="Horizonte da previsão"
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
            locale={{ emptyText: <EmptyState title="Sem movimento no período" /> }}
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
              { title: 'Mês', dataIndex: 'month', render: (m: string) => monthLabel(m) },
              {
                title: 'Entradas',
                children: [
                  { title: 'Previsto', dataIndex: 'in_expected', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: 'Realizado', dataIndex: 'in_actual', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ],
              },
              {
                title: 'Saídas',
                children: [
                  { title: 'Previsto', dataIndex: 'out_expected', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: 'Realizado', dataIndex: 'out_actual', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ],
              },
              {
                title: 'Saldo do período',
                children: [
                  { title: 'Previsto', dataIndex: 'expected_period', align: 'right', onCell: (r) => ({ style: neg(r.expected_period) }), render: money },
                  { title: 'Realizado', dataIndex: 'realized_period', align: 'right', onCell: (r) => ({ style: neg(r.realized_period) }), render: money },
                ],
              },
              {
                title: 'Saldo acumulado',
                children: [
                  { title: 'Previsto', dataIndex: 'expected_accum', align: 'right', onCell: (r) => ({ style: neg(r.expected_accum) }), render: money },
                  { title: 'Realizado', dataIndex: 'realized_accum', align: 'right', onCell: (r) => ({ style: neg(r.realized_accum) }), render: money },
                ],
              },
            ]}
          />
        </Panel>

        {showAging ? (
          <>
            <Panel title="Vencimentos (Aging)" padded={false} style={{ overflow: 'hidden' }}>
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
                locale={{ emptyText: <EmptyState title="Nenhum vencimento em aberto" description="Parcelas e contas em aberto aparecem aqui após o lançamento." /> }}
                columns={[
                  {
                    title: 'Faixa',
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
                  { title: 'A receber (qtd)', dataIndex: ['in', 'count'], align: 'right', onCell: () => ({ style: tabularNums }) },
                  { title: 'A receber', dataIndex: ['in', 'total_minor'], align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: 'A pagar (qtd)', dataIndex: ['out', 'count'], align: 'right', onCell: () => ({ style: tabularNums }) },
                  { title: 'A pagar', dataIndex: ['out', 'total_minor'], align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ]}
              />
            </Panel>

            {truncated ? <Alert type="warning" showIcon message="Mais de 5.000 itens em aberto: vencimentos e previsão estão incompletos." /> : null}

            <Panel
              title="Por cliente ou fornecedor"
              extra={
                bucketFilter !== 'all' ? (
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Pill tone="info">{AGING_LABELS[bucketFilter]}</Pill>
                    <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setBucketFilter('all')}>
                      Ver todas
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
                locale={{ emptyText: <EmptyState title="Nenhum valor neste filtro" description="Escolha outra faixa ou veja todas as pendências." /> }}
                columns={[
                  { title: 'Tipo', dataIndex: 'side', render: (side: 'in' | 'out') => (side === 'in' ? 'Cliente' : 'Fornecedor') },
                  { title: 'Cliente ou fornecedor', dataIndex: 'party' },
                  { title: 'Documentos', dataIndex: 'count', align: 'right', onCell: () => ({ style: tabularNums }) },
                  { title: 'Vencimento mais antigo', dataIndex: 'oldest_due', render: (d: string) => formatDatePt(d) },
                  { title: 'Dias de atraso', dataIndex: 'days_overdue', align: 'right', onCell: () => ({ style: tabularNums }), render: (days: number) => (days > 0 ? days : '—') },
                  { title: 'Saldo em aberto', dataIndex: 'total_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                ]}
              />
            </Panel>

            <Panel title="Previsão por faixa" padded={false} style={{ overflow: 'hidden' }}>
              <Table
                size="middle"
                pagination={false}
                loading={aging.loading && !agingItems.length}
                scroll={{ x: 420 }}
                rowKey="window"
                dataSource={agingItems.length ? FORECAST_WINDOWS.map((window) => ({ window, ...agingSummary.forecast[window] })) : []}
                locale={{ emptyText: <EmptyState title="Nada a vencer no horizonte" description="Sem entradas ou saídas previstas nos próximos 90 dias." /> }}
                columns={[
                  { title: 'Período', dataIndex: 'window', render: (w: (typeof FORECAST_WINDOWS)[number]) => FORECAST_LABELS[w] },
                  { title: 'A receber', dataIndex: 'in_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: 'A pagar', dataIndex: 'out_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                  { title: 'Líquido', dataIndex: 'net_minor', align: 'right', onCell: (r) => ({ style: neg(r.net_minor) }), render: money },
                ]}
              />
            </Panel>
          </>
        ) : null}
      </div>
      <p style={{ marginTop: 12, opacity: 0.65, fontSize: 13 }}>
        Vencimentos somam saldos em aberto em reais após pagamentos e notas de crédito; faturas anuladas ou em rascunho e contas canceladas ou rejeitadas ficam de fora.
        {showAging ? ' Previsto usa parcelas e contas em aberto; realizado usa pagamentos e contas pagas.' : ' Regime de caixa, só em reais; precisa de acesso ao financeiro.'}
      </p>
    </>
  );
}
