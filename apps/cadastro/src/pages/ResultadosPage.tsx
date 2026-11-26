import { Button, Table, theme } from 'antd';
import { BarChartOutlined, DeleteOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { LinkRow, ResultadoCargo, VotoRow } from '../data/model';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, tabular } from '../flutics-ui';
import { Numero } from '../components/bits';
import { VOTO_TIPO } from '../utils/labels';
import { demo } from '../utils/demo';

function Bar({ label, numero, partido, votos, total, tone, winner }: { label: string; numero?: string; partido?: string; votos: number; total: number; tone: 'primary' | 'neutral' | 'danger' | 'info'; winner?: boolean }) {
  const { token } = theme.useToken();
  const pct = total ? (votos / total) * 100 : 0;
  const color = tone === 'primary' ? token.colorPrimary : tone === 'danger' ? token.colorError : tone === 'info' ? '#3B82F6' : token.colorTextTertiary;
  return (
    <div style={{ display: 'grid', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {numero && <Numero value={numero} />}
        <span style={{ fontWeight: winner ? 650 : 550, fontSize: 13.5 }}>{label}</span>
        {partido && <Pill tone="neutral" dot={false}>{partido}</Pill>}
        {winner && <Pill tone="success" dot={false}>Mais votado</Pill>}
        <span style={{ marginLeft: 'auto', ...tabular, fontSize: 13.5, fontWeight: 600 }}>{votos}</span>
        <span style={{ ...tabular, fontSize: 12.5, color: token.colorTextTertiary, width: 48, textAlign: 'right' }}>{pct.toFixed(1)}%</span>
      </div>
      <div style={{ height: 8, borderRadius: 99, background: token.colorFillSecondary, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${pct}%`, minWidth: votos > 0 ? 4 : 0, borderRadius: 99, background: color }} />
      </div>
    </div>
  );
}

function CargoResultado({ r }: { r: ResultadoCargo }) {
  const sorted = [...r.candidatos].sort((a, b) => b.votos - a.votos);
  const top = sorted[0]?.votos ?? 0;
  return (
    <Panel title={r.cargo_nome} extra={<Pill tone="neutral" dot={false}>{r.total} votos apurados</Pill>}>
      <div style={{ display: 'grid', gap: 14 }}>
        {sorted.map((c) => (
          <Bar key={c.numero} numero={c.numero} label={c.nome} partido={c.partido} votos={c.votos} total={r.total} tone="primary" winner={c.votos === top && top > 0} />
        ))}
        {r.legenda > 0 && <Bar label="Legenda" votos={r.legenda} total={r.total} tone="info" />}
        <Bar label="Branco" votos={r.branco} total={r.total} tone="neutral" />
        <Bar label="Nulo" votos={r.nulo} total={r.total} tone="danger" />
      </div>
    </Panel>
  );
}

function Auditoria() {
  const votos = useQuery<VotoRow>('lista_votos', {});
  const links = useQuery<LinkRow>('links', {});
  if (!votos.rows.length) return null;
  // Show the urna's label, never the raw link hash.
  const labelByHash = new Map(links.rows.map((l) => [l.token_hash, l.label]));
  return (
    <Panel title="Cédulas registradas" padded={false}>
      <Table<VotoRow>
        rowKey="id"
        dataSource={votos.rows}
        pagination={false}
        scroll={{ x: 'max-content' }}
        columns={[
          { title: 'Urna', dataIndex: 'link_hash', render: (h: string) => <span style={{ whiteSpace: 'nowrap' }}>{labelByHash.get(h) ?? (links.rows.length ? 'Link sem rótulo' : '—')}</span> },
          { title: 'Cargo', dataIndex: 'cargo' },
          { title: 'Voto', key: 'tipo', render: (_: unknown, r: VotoRow) => <Pill tone={VOTO_TIPO[r.tipo].tone} dot={false}>{VOTO_TIPO[r.tipo].label}</Pill> },
          { title: 'Número', dataIndex: 'numero', render: (n: string | null) => (n ? <Numero value={n} /> : '—') },
          { title: '', key: 'act', width: 48, align: 'right', render: () => <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label="Excluir voto" onClick={demo('Excluir voto')} /> },
        ]}
      />
    </Panel>
  );
}

export function ResultadosPage() {
  const resultados = useQuery<ResultadoCargo>('resultados', {});
  const fallback = queryFallback(resultados, 'Resultados');
  if (fallback) return <>{fallback}</>;

  return (
    <>
      <PageHeader title="Resultados" subtitle="Apuração por cargo: candidatos, legenda, brancos e nulos." />
      {resultados.rows.length ? (
        <div style={{ display: 'grid', gap: 16 }}>
          {resultados.rows.map((r) => (
            <CargoResultado key={r.cargo_id} r={r} />
          ))}
          <Auditoria />
        </div>
      ) : (
        <Panel>
          <EmptyState icon={<BarChartOutlined />} title="Sem votos" description="Os resultados aparecem aqui conforme as cédulas são registradas." />
        </Panel>
      )}
    </>
  );
}
