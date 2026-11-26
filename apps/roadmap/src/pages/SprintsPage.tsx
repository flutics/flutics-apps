import { Button, theme } from 'antd';
import { PlusOutlined, RocketOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { BurndownPoint, SprintRow } from '../data/model';
import { EmptyState, Meter, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { SPRINT_STATE } from '../utils/labels';
import { dateLabel } from '../utils/time';
import { demo } from '../utils/demo';

function Burndown({ points }: { points: BurndownPoint[] }) {
  const { token } = theme.useToken();
  if (points.length < 2) return null;
  const W = 520;
  const H = 150;
  const pad = 8;
  const max = Math.max(...points.map((p) => Math.max(p.remaining, p.ideal))) || 1;
  const x = (i: number) => pad + (i / (points.length - 1)) * (W - pad * 2);
  const y = (v: number) => pad + (1 - v / max) * (H - pad * 2);
  const line = (sel: (p: BurndownPoint) => number) => points.map((p, i) => `${x(i)},${y(sel(p))}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label="Burndown do sprint" style={{ display: 'block' }}>
      <polyline points={line((p) => p.ideal)} fill="none" stroke={token.colorTextTertiary} strokeWidth={1.5} strokeDasharray="4 4" />
      <polyline points={line((p) => p.remaining)} fill="none" stroke={token.colorPrimary} strokeWidth={2.5} strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={i} cx={x(i)} cy={y(p.remaining)} r={2.5} fill={token.colorPrimary} />
      ))}
    </svg>
  );
}

function ActiveSprint() {
  const { token } = theme.useToken();
  const active = useQuery<SprintRow>('active_sprint', {});
  const s = active.rows[0];
  const burndown = useQuery<BurndownPoint>('sprint_burndown', { sprint_id: s?.id }, { enabled: !!s });
  if (!s) return null;
  return (
    <Panel
      title="Sprint ativo"
      extra={<Button onClick={demo('Concluir sprint')}>Concluir sprint</Button>}
    >
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.2fr)', gap: 20, alignItems: 'center' }} className="rm-sprint-grid">
        <div style={{ display: 'grid', gap: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontWeight: 650, fontSize: 16 }}>{s.name}</span>
              <Pill tone={SPRINT_STATE[s.state].tone}>{SPRINT_STATE[s.state].label}</Pill>
            </div>
            <div style={{ fontSize: 13, color: token.colorTextSecondary, marginTop: 2 }}>{s.goal}</div>
            {s.start_date && s.end_date && <div style={{ fontSize: 12.5, color: token.colorTextTertiary, marginTop: 4 }}>{dateLabel(s.start_date)} – {dateLabel(s.end_date)}</div>}
          </div>
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span>Pontos concluídos</span>
              <span style={{ fontVariantNumeric: 'tabular-nums', color: token.colorTextSecondary }}>{s.points_done}/{s.points_total}</span>
            </div>
            <Meter value={s.points_done} min={s.points_total} tone="primary" />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 4 }}>
              <span>Issues concluídas</span>
              <span style={{ fontVariantNumeric: 'tabular-nums', color: token.colorTextSecondary }}>{s.done_count}/{s.issue_count}</span>
            </div>
            <Meter value={s.done_count} min={s.issue_count} tone="success" />
          </div>
        </div>
        <div>
          <div style={{ fontSize: 12.5, color: token.colorTextTertiary, marginBottom: 6 }}>Burndown</div>
          <Burndown points={burndown.rows} />
        </div>
      </div>
    </Panel>
  );
}

function SprintRowItem({ s }: { s: SprintRow }) {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600 }}>{s.name}</span>
          <Pill tone={SPRINT_STATE[s.state].tone}>{SPRINT_STATE[s.state].label}</Pill>
        </div>
        <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>
          {s.start_date && s.end_date ? `${dateLabel(s.start_date)} – ${dateLabel(s.end_date)}` : 'Sem datas'} · {s.issue_count} issues · {s.points_done}/{s.points_total} pts
        </div>
      </div>
      {s.state === 'planned' && <Button size="small" onClick={demo('Iniciar sprint')}>Iniciar</Button>}
      <Button size="small" type="text" onClick={demo('Editar sprint')}>Editar</Button>
    </div>
  );
}

export function SprintsPage() {
  const sprints = useQuery<SprintRow>('list_sprints', {});
  const fallback = queryFallback(sprints, 'Sprints');
  if (fallback) return <>{fallback}</>;
  const order = { active: 0, planned: 1, completed: 2 } as const;
  const rows = [...sprints.rows].sort((a, b) => order[a.state] - order[b.state]);

  return (
    <>
      <PageHeader
        title="Sprints"
        subtitle="Sprint ativo, burndown e próximos ciclos."
        extra={<Button type="primary" icon={<PlusOutlined />} onClick={demo('Novo sprint')}>Novo sprint</Button>}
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
          <EmptyState icon={<RocketOutlined />} title="Nenhum sprint" description="Crie um sprint para planejar o próximo ciclo." action={{ label: 'Novo sprint', onClick: demo('Novo sprint') }} />
        </Panel>
      )}
    </>
  );
}
