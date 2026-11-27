import { Button, Skeleton, Table, theme, type TableColumnsType } from 'antd';
import { BarChartOutlined, DeleteOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { LinkRow, ResultadoCargo, VotoRow } from '../data/model';
import { EmptyState, ErrorState, PageHeader, Panel, Pill, queryFallback, tabular, useBreakpoint } from '../flutics-ui';
import { Count, Numero } from '../components/bits';
import { VOTO_TIPO } from '../utils/labels';
import { demo } from '../utils/demo';

const percent = new Intl.NumberFormat('pt-BR', { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });

function Bar({ label, numero, partido, votos, total, tone, badge }: { label: string; numero?: string; partido?: string; votos: number; total: number; tone: 'primary' | 'neutral' | 'danger' | 'info'; badge?: string }) {
  const { token } = theme.useToken();
  const pct = total ? (votos / total) * 100 : 0;
  const color = tone === 'primary' ? token.colorPrimary : tone === 'danger' ? token.colorError : tone === 'info' ? '#3B82F6' : token.colorTextTertiary;
  return (
    <div style={{ display: 'grid', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px 8px', minWidth: 0 }}>
          {numero && <Numero value={numero} />}
          <span style={{ fontWeight: badge ? 650 : 550, fontSize: 13.5 }}>{label}</span>
          {partido && <Pill tone="neutral" dot={false}>{partido}</Pill>}
          {badge && <Pill tone="success" dot={false}>{badge}</Pill>}
        </div>
        <span style={{ marginLeft: 'auto', ...tabular, fontSize: 13.5, fontWeight: 600 }}>{votos}</span>
        <span style={{ ...tabular, fontSize: 12.5, color: token.colorTextSecondary, width: 48, textAlign: 'right' }}>{percent.format(pct / 100)}</span>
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
  const tie = sorted.filter((c) => c.votos === top).length > 1;
  return (
    <Panel title={r.cargo_nome} extra={<Count n={r.total} one="voto apurado" many="votos apurados" />}>
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16 }}>
        {sorted.map((c) => (
          <Bar key={c.numero} numero={c.numero} label={c.nome} partido={c.partido} votos={c.votos} total={r.total} tone="primary" badge={c.votos === top && top > 0 ? (tie ? 'Empate' : 'Mais votado') : undefined} />
        ))}
        {r.legenda > 0 && <Bar label="Legenda" votos={r.legenda} total={r.total} tone="info" />}
        <Bar label="Branco" votos={r.branco} total={r.total} tone="neutral" />
        <Bar label="Nulo" votos={r.nulo} total={r.total} tone="danger" />
      </div>
    </Panel>
  );
}

function Auditoria() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const votos = useQuery<VotoRow>('lista_votos', {});
  const links = useQuery<LinkRow>('links', {});
  const title = 'Votos registrados';
  if (votos.error || links.error) return <Panel title={title}><ErrorState onRetry={() => { void votos.refetch(); void links.refetch(); }} /></Panel>;
  if (votos.loading || links.loading) return <Panel title={title}><Skeleton active /></Panel>;
  if (!votos.rows.length) return null;
  // Show the link's label, never the raw link hash.
  const labelByHash = new Map(links.rows.map((l) => [l.token_hash, l.label]));
  const urna = (h: string) => labelByHash.get(h) ?? (links.rows.length ? 'Link sem rótulo' : '—');
  const tipo = (v: VotoRow) => <Pill tone={VOTO_TIPO[v.tipo].tone} dot={false}>{VOTO_TIPO[v.tipo].label}</Pill>;
  const remove = (v: VotoRow) => <Button type="text" size="small" danger icon={<DeleteOutlined />} aria-label={`Excluir voto de ${v.cargo}, ${urna(v.link_hash)}`} onClick={demo('Excluir voto')} />;
  // On phones the five columns become two, so nothing is cut off.
  const columns: TableColumnsType<VotoRow> = mobile
    ? [
        { title: 'Cargo', key: 'cargo', render: (_, v) => <><div style={{ fontWeight: 550 }}>{v.cargo}</div><div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{urna(v.link_hash)}</div></> },
        { title: 'Voto', key: 'tipo', render: (_, v) => <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>{tipo(v)}{v.numero && <Numero value={v.numero} />}</span> },
        { title: '', key: 'act', width: 48, align: 'right', render: (_, v) => remove(v) },
      ]
    : [
        { title: 'Link', dataIndex: 'link_hash', render: (h: string) => <span style={{ whiteSpace: 'nowrap' }}>{urna(h)}</span> },
        { title: 'Cargo', dataIndex: 'cargo' },
        { title: 'Voto', key: 'tipo', render: (_, v) => tipo(v) },
        { title: 'Número', dataIndex: 'numero', render: (n: string | null) => (n ? <Numero value={n} /> : '—') },
        { title: '', key: 'act', width: 48, align: 'right', render: (_, v) => remove(v) },
      ];
  return (
    <Panel title={title} extra={<Count n={votos.rows.length} one="voto" many="votos" />} padded={false}>
      <Table<VotoRow> rowKey="id" dataSource={votos.rows} pagination={{ pageSize: 8, showSizeChanger: false, hideOnSinglePage: true }} columns={columns} />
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
