import { useMemo } from 'react';
import { Alert, Button, Skeleton, Table } from 'antd';
import { useQuery } from '@flutics/sdk';
import { alertRows, stateText, toOverview, updatedText, type AlertRow, type HealthRow, type Status, type Subsystem } from './data';
import { STAGES } from './flow-data';
import { brl } from './format';
import { toOrder, type PipelineRow } from './pipeline';
import { StatusGlyph, StatusText } from './status';

function useAreas() {
  const q = useQuery<HealthRow>('area_health');
  const overview = useMemo(() => toOverview(q.rows), [q.rows]);
  return { q, overview };
}

function Loading({ q, children }: { q: { data: unknown; error: { message: string } | null; refetch: () => unknown }; children: React.ReactNode }) {
  if (q.data) return <>{children}</>;
  return q.error
    ? <Alert type="error" showIcon message="Não foi possível ler as áreas." description={q.error.message} action={<Button size="small" onClick={() => void q.refetch()}>Tentar de novo</Button>} />
    : <Skeleton active paragraph={{ rows: 6 }} />;
}

export function Alerts() {
  const { q, overview } = useAreas();
  const rows = alertRows(overview.subsystems);
  return (
    <Loading q={q}>
      <section className="cc-frame" aria-label="Alertas">
        <div className="cc-fhead"><h2>Alertas</h2><span className="cc-note">{rows.length ? `${rows.length} em aberto` : 'Nenhum alerta em aberto'}</span></div>
        <Table<AlertRow> size="middle" pagination={false} rowKey="key" dataSource={rows} scroll={{ x: 560 }} locale={{ emptyText: 'Tudo em dia nas áreas que você acessa.' }}
          columns={[
            { title: 'Severidade', dataIndex: 'status', render: (s: Status) => <StatusText status={s} /> },
            { title: 'Alerta', dataIndex: 'text' },
            { title: 'Subsistema', dataIndex: 'area' },
            { title: 'Atualização', dataIndex: 'since', render: (v: string) => <span className="cc-note">{v}</span> },
          ]} />
      </section>
    </Loading>
  );
}

export function Analytics() {
  const { q, overview } = useAreas();
  const pipeline = useQuery<PipelineRow>('order_pipeline', { limit: 200 });
  const orders = useMemo(() => pipeline.rows.map((r) => toOrder(r)), [pipeline.rows]);
  const { summary, subsystems } = overview;
  return (
    <Loading q={q}>
      <div className="cc-stack">
        <section className="cc-kpis" aria-label="Indicadores">
          <div><b>{summary.index ?? '–'}</b><span>índice de saúde ({summary.known} de {summary.total} áreas lidas)</span></div>
          <div><b>{summary.alerts}</b><span>alertas em aberto</span></div>
          <div className={summary.critical ? 'cc-bad' : ''}><b>{summary.critical}</b><span>áreas críticas</span></div>
          <div><b>{orders.length}</b><span>pedidos em andamento</span></div>
        </section>
        <div className="cc-grid">
          <section className="cc-frame" aria-label="Distribuição">
            <h2>Distribuição por área</h2>
            <Table<Subsystem> size="small" pagination={false} rowKey="slug" dataSource={subsystems.filter((s) => s.counts)} scroll={{ x: 360 }} locale={{ emptyText: 'Sem dados das áreas.' }}
              columns={[
                { title: 'Área', dataIndex: 'label' },
                { title: 'Abertos', align: 'right', render: (_, s) => s.counts!.active },
                { title: 'Atrasados', align: 'right', render: (_, s) => s.counts!.overdue },
                { title: 'Vencendo', align: 'right', render: (_, s) => s.counts!.dueSoon },
              ]} />
          </section>
          <section className="cc-frame" aria-label="Fluxo do pedido">
            <h2>Fluxo do pedido</h2>
            <Table size="small" pagination={false} rowKey="key" scroll={{ x: 360 }} locale={{ emptyText: 'Sem pedidos ou sem acesso a Vendas.' }}
              dataSource={STAGES.map((s) => { const list = orders.filter((o) => o.stage === s.key); return { key: s.key, label: s.label, n: list.length, v: list.reduce((a, o) => a + o.value, 0) }; })}
              columns={[
                { title: 'Etapa', dataIndex: 'label' },
                { title: 'Pedidos', dataIndex: 'n', align: 'right' },
                { title: 'Valor', dataIndex: 'v', align: 'right', render: (v: number) => brl(v) },
              ]} />
          </section>
          <section className="cc-frame" aria-label="Cobertura de dados">
            <h2>Cobertura de dados</h2>
            <Table<Subsystem> size="small" pagination={false} rowKey="slug" dataSource={subsystems} scroll={{ x: 360 }}
              columns={[
                { title: 'Fonte', dataIndex: 'app' },
                { title: 'Última leitura', render: (_, s) => <span className="cc-note">{updatedText(s)}</span> },
                { title: 'Estado', render: (_, s) => <span className="cc-status"><StatusGlyph status={s.status} />{stateText(s)}</span> },
              ]} />
          </section>
        </div>
      </div>
    </Loading>
  );
}
