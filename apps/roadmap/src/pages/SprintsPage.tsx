import { Button, Popconfirm, Progress, Skeleton, theme } from 'antd';
import { PlusOutlined, RocketOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { BurndownPoint, SprintRow } from '../data/model';
import { EmptyState, ErrorState, PageHeader, Panel, Pill, queryFallback, useBreakpoint, useRefetchOnChange } from '../flutics-ui';
import { SPRINT_STATE } from '../utils/labels';
import { dateLabel } from '../utils/time';
import { useApp } from '../state/app';

function Burndown({ points }: { points: BurndownPoint[] }) {
  const { token } = theme.useToken();
  if (points.length < 2) return <div style={{ fontSize: 13, color: token.colorTextSecondary }}>O burndown aparece a partir do segundo dia do sprint.</div>;
  const W = 100;
  const H = 100;
  const max = Math.max(...points.map((p) => Math.max(p.remaining, p.ideal))) || 1;
  const x = (i: number) => (i / (points.length - 1)) * W;
  const y = (v: number) => (1 - v / max) * H;
  const line = (sel: (p: BurndownPoint) => number) => points.map((p, i) => `${x(i)},${y(sel(p))}`).join(' ');
  const first = points[0];
  const last = points[points.length - 1];
  const axis = { fontSize: 11.5, color: token.colorTextSecondary, fontVariantNumeric: 'tabular-nums' } as const;
  const key = (color: string, dashed: boolean, text: string) => (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span aria-hidden style={{ width: 16, borderTop: `2px ${dashed ? 'dashed' : 'solid'} ${color}` }} />
      {text}
    </span>
  );
  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 8, marginBottom: 10, fontSize: 12.5, color: token.colorTextSecondary }}>
        <span style={{ fontWeight: 600, color: token.colorText }}>Pontos restantes</span>
        <span style={{ display: 'inline-flex', gap: 14 }}>
          {key(token.colorPrimary, false, `Atual: ${last.remaining}`)}
          {key(token.colorTextTertiary, true, `Ideal: ${Math.round(last.ideal)}`)}
        </span>
      </figcaption>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '4px 8px' }}>
        <div style={{ ...axis, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', textAlign: 'right', lineHeight: 1 }}>
          <span>{max}</span>
          <span>0</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={150} role="img" aria-label={`Burndown do sprint: ${last.remaining} pontos restantes, ideal ${Math.round(last.ideal)}`} style={{ display: 'block', overflow: 'visible' }}>
          {[0, H / 2, H].map((g) => (
            <line key={g} x1={0} x2={W} y1={g} y2={g} stroke={token.colorBorderSecondary} vectorEffect="non-scaling-stroke" />
          ))}
          <polyline points={line((p) => p.ideal)} fill="none" stroke={token.colorTextTertiary} strokeWidth={1.5} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <polyline points={line((p) => p.remaining)} fill="none" stroke={token.colorPrimary} strokeWidth={2.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        </svg>
        <span />
        <div style={{ ...axis, display: 'flex', justifyContent: 'space-between' }}>
          <span>{dateLabel(first.date)}</span>
          <span>{dateLabel(last.date)}</span>
        </div>
      </div>
    </figure>
  );
}

const percent = (done: number, total: number) => (total ? (done / total) * 100 : 0);

function ActiveSprint() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(900);
  const { board, run, busy } = useApp();
  const active = useQuery<SprintRow>('active_sprint', { board_id: board!.id });
  const s = active.rows[0];
  const burndown = useQuery<BurndownPoint>('sprint_burndown', { sprint_id: s?.id }, { enabled: !!s });
  // refetch() ignores `enabled`, so the burndown only joins once there is a sprint to ask about.
  useRefetchOnChange(active, ...(s ? [burndown] : []));
  if (active.error) return <Panel title="Sprint ativo"><ErrorState onRetry={() => void active.refetch()} /></Panel>;
  if (active.loading && !active.data) return <Panel title="Sprint ativo"><Skeleton active /></Panel>;
  if (!s) return null;
  return (
    <Panel
      title="Sprint ativo"
      extra={
        <Popconfirm title="Concluir o sprint?" description="As issues abertas passam para o próximo sprint planejado." okText="Concluir" cancelText="Voltar" onConfirm={() => run('complete_sprint', { id: s.id }, 'Sprint concluído.')}>
          <Button loading={busy === 'complete_sprint'}>Concluir sprint</Button>
        </Popconfirm>
      }
    >
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? 'minmax(0, 1fr)' : 'minmax(0, 1fr) minmax(0, 1.2fr)', gap: 28, alignItems: 'center' }}>
        <div style={{ display: 'grid', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 650, fontSize: 16 }}>{s.name}</span>
              <Pill tone={SPRINT_STATE[s.state].tone}>{SPRINT_STATE[s.state].label}</Pill>
            </div>
            <div style={{ fontSize: 13, color: token.colorTextSecondary, marginTop: 2 }}>{s.goal}</div>
            {s.start_date && s.end_date && <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 4 }}>{dateLabel(s.start_date)} – {dateLabel(s.end_date)}</div>}
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span>Pontos concluídos</span>
              <span style={{ fontVariantNumeric: 'tabular-nums', color: token.colorTextSecondary }}>{s.points_done}/{s.points_total}</span>
            </div>
            <Progress percent={percent(s.points_done, s.points_total)} showInfo={false} size="small" aria-label="Pontos concluídos" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 4 }}>
              <span>Issues concluídas</span>
              <span style={{ fontVariantNumeric: 'tabular-nums', color: token.colorTextSecondary }}>{s.done_count}/{s.issue_count}</span>
            </div>
            <Progress percent={percent(s.done_count, s.issue_count)} showInfo={false} size="small" strokeColor={token.colorSuccess} aria-label="Issues concluídas" />
          </div>
        </div>
        <Burndown points={burndown.rows} />
      </div>
    </Panel>
  );
}

function SprintRowItem({ s }: { s: SprintRow }) {
  const { token } = theme.useToken();
  const { run, busy, edit } = useApp();
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12, padding: '12px 18px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
      <div style={{ flex: '1 1 220px', minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600 }}>{s.name}</span>
          <Pill tone={SPRINT_STATE[s.state].tone}>{SPRINT_STATE[s.state].label}</Pill>
        </div>
        <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>
          {s.start_date && s.end_date ? `${dateLabel(s.start_date)} – ${dateLabel(s.end_date)}` : 'Sem datas'} · {s.issue_count ? `${s.issue_count} issues · ${s.points_done}/${s.points_total} pts` : 'sem issues'}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
        {s.state === 'planned' && <Button size="small" loading={busy === s.id} onClick={() => run('start_sprint', { id: s.id }, 'Sprint iniciado.', s.id)}>Iniciar</Button>}
        <Button size="small" type="text" onClick={() => edit({ kind: 'sprint', sprint: s })}>Editar</Button>
        <Popconfirm
          title={`Excluir ${s.name}?`}
          description="As issues continuam no quadro, sem sprint."
          okText="Excluir"
          cancelText="Voltar"
          okButtonProps={{ danger: true }}
          onConfirm={() => run('delete_sprint', { id: s.id }, 'Sprint excluído.', `delete-${s.id}`)}
        >
          <Button size="small" type="text" danger loading={busy === `delete-${s.id}`} aria-label={`Excluir sprint ${s.name}`}>Excluir</Button>
        </Popconfirm>
      </div>
    </div>
  );
}

export function SprintsPage() {
  const { board, edit } = useApp();
  const sprints = useQuery<SprintRow>('list_sprints', { board_id: board!.id });
  useRefetchOnChange(sprints);
  const fallback = queryFallback({ ...sprints, loading: sprints.loading && !sprints.data }, 'Sprints');
  if (fallback) return <>{fallback}</>;
  const order = { active: 0, planned: 1, completed: 2 } as const;
  const rows = [...sprints.rows].sort((a, b) => order[a.state] - order[b.state]);

  return (
    <>
      <PageHeader
        title="Sprints"
        subtitle="Sprint ativo, burndown e próximos ciclos."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => edit({ kind: 'sprint' })}>Novo sprint</Button>}
      />
      {sprints.rows.length ? (
        <div style={{ display: 'grid', gap: 16 }}>
          <ActiveSprint />
          <Panel title="Todos os sprints" padded={false}>
            {rows.map((s) => (
              <SprintRowItem key={s.id} s={s} />
            ))}
          </Panel>
        </div>
      ) : (
        <Panel>
          <EmptyState icon={<RocketOutlined />} title="Nenhum sprint" description="Crie um sprint para planejar o próximo ciclo." action={{ label: 'Novo sprint', onClick: () => edit({ kind: 'sprint' }) }} />
        </Panel>
      )}
    </>
  );
}
