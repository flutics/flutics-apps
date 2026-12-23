import { useMemo, useState, type CSSProperties } from 'react';
import { Alert, Button, Segmented, Table } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import {
  FORECAST_LABELS,
  FORECAST_WINDOWS,
  ITEMS_CSV_HEADER,
  OVERDUE_BUCKETS,
  SUMMARY_CSV_HEADER,
  itemsCsvRows,
  summarize,
  summaryCsvRows,
  topOverdue,
  type CashAgingItem,
  type CashAgingSide,
} from '../domain/cashAging';
import { exportCsv } from '../utils/exportCsv';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { AGING_LABELS, formatDatePt, todaySaoPaulo } from '../utils/labels';

type Row = { month: string; in_actual: number; out_actual: number; in_expected: number; out_expected: number };

const monthLabel = (iso: string) => {
  const d = new Date(`${String(iso).slice(0, 7)}-15T12:00:00`);
  return d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' });
};

export function CashFlowPage() {
  const flow = useQuery<Row>('cash_flow');
  const aging = useQuery<CashAgingItem>('cash_aging_items', { limit: 5000 });
  const [topSide, setTopSide] = useState<CashAgingSide>('in');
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
  const topRows = useMemo(() => topOverdue(agingItems, topSide, today), [agingItems, topSide, today]);
  const truncated = aging.rows.length >= 5000;
  const canExport = !aging.loading && agingItems.length > 0;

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
  const showAging = !aging.error;

  return (
    <>
      <PageHeader
        title="Fluxo de caixa"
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
      {showAging && truncated ? <Alert type="warning" showIcon style={{ marginTop: 16 }} message="Mais de 5.000 itens em aberto: inadimplência e previsão estão incompletas." /> : null}
      {showAging ? (
        <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
          <Panel title="Inadimplência" padded={false} style={{ overflow: 'hidden' }}>
            <Table
              size="middle"
              pagination={false}
              loading={aging.loading && !agingItems.length}
              scroll={{ x: 520 }}
              rowKey="bucket"
              dataSource={agingItems.length ? OVERDUE_BUCKETS.map((bucket) => ({ bucket, ...agingSummary.overdue[bucket] })) : []}
              locale={{ emptyText: <EmptyState title="Nenhum vencido em aberto" description="Parcelas e contas em dia ou a vencer não entram aqui." /> }}
              columns={[
                { title: 'Faixa', dataIndex: 'bucket', render: (b: string) => AGING_LABELS[b] ?? b },
                { title: 'A receber (qtd)', dataIndex: ['in', 'count'], align: 'right', onCell: () => ({ style: tabularNums }) },
                { title: 'A receber', dataIndex: ['in', 'total_minor'], align: 'right', onCell: () => ({ style: tabularNums }), render: money },
                { title: 'A pagar (qtd)', dataIndex: ['out', 'count'], align: 'right', onCell: () => ({ style: tabularNums }) },
                { title: 'A pagar', dataIndex: ['out', 'total_minor'], align: 'right', onCell: () => ({ style: tabularNums }), render: money },
              ]}
            />
          </Panel>
          <Panel title="Previsão de caixa" padded={false} style={{ overflow: 'hidden' }}>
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
          <Panel
            title="Maiores atrasos"
            extra={<Segmented value={topSide} onChange={(v) => setTopSide(v as CashAgingSide)} options={[{ value: 'in', label: 'A receber' }, { value: 'out', label: 'A pagar' }]} />}
            padded={false}
            style={{ overflow: 'hidden' }}
          >
            <Table
              size="middle"
              pagination={false}
              loading={aging.loading && !agingItems.length}
              scroll={{ x: 560 }}
              rowKey="id"
              dataSource={topRows}
              locale={{ emptyText: <EmptyState title="Nenhum atraso neste lado" description="Troque para o outro lado ou aguarde novos vencimentos." /> }}
              columns={[
                {
                  title: 'Documento',
                  dataIndex: 'doc',
                  render: (doc: string, r) => (r.side === 'in' ? <Link to={`/faturas/${r.ref_id}`}>{doc}</Link> : doc),
                },
                { title: 'Cliente ou fornecedor', dataIndex: 'party' },
                { title: 'Vencimento', dataIndex: 'due_date', render: (d: string) => formatDatePt(d) },
                { title: 'Dias de atraso', dataIndex: 'days_overdue', align: 'right', onCell: () => ({ style: tabularNums }) },
                { title: 'Saldo', dataIndex: 'open_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: money },
              ]}
            />
          </Panel>
        </div>
      ) : null}
      <p style={{ marginTop: 12, opacity: 0.65, fontSize: 13 }}>
        Meses passados mostram o que foi recebido e pago. O mês atual e os próximos somam o que está previsto em parcelas e contas em aberto; o atrasado entra no mês atual.
        {showAging ? ' Inadimplência, previsão e exportações usam até 5.000 itens em aberto em reais.' : ' Regime de caixa, só em reais; precisa de acesso ao financeiro.'}
      </p>
    </>
  );
}