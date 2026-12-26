import { Typography, theme } from 'antd';
import { CheckSquareOutlined, ClockCircleOutlined, ReadOutlined, TeamOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import type { AssignmentRow, ClassRow, SubmissionRow } from '../data/model';
import { Avatar, EmptyState, PageHeader, Panel, Pill, RowCard, StatGrid, StatTile, queryFallback } from '../flutics-ui';
import { dateLabel, dueBadge, relTime } from '../utils/time';

function ReviewRow({ s }: { s: SubmissionRow }) {
  const { token } = theme.useToken();
  return (
    <RowCard onClick={() => navigateApp(`/avaliacoes/${s.assignment_id}`)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Avatar name={s.student_name} size={34} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.student_name}</div>
          <div style={{ fontSize: 13, color: token.colorTextSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.assignment_title}</div>
        </div>
        <span style={{ fontSize: 12.5, color: token.colorTextTertiary, whiteSpace: 'nowrap' }}>{s.submitted_at ? `entregue ${relTime(s.submitted_at)}` : ''}</span>
      </div>
    </RowCard>
  );
}

function UpcomingRow({ a }: { a: AssignmentRow }) {
  const { token } = theme.useToken();
  const due = dueBadge(a.due_at);
  return (
    <RowCard onClick={() => navigateApp(`/avaliacoes/${a.id}`)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.title}</div>
          <div style={{ fontSize: 13, color: token.colorTextSecondary }}>{a.class_name} · {a.submitted_count}/{a.submission_count} entregues</div>
        </div>
        {due ? <Pill tone={due.tone}>{due.label}</Pill> : <span style={{ fontSize: 12.5, color: token.colorTextTertiary }}>{a.due_at ? dateLabel(a.due_at) : 'Sem prazo'}</span>}
      </div>
    </RowCard>
  );
}

export function OverviewPage() {
  const classes = useQuery<ClassRow>('t_classes', {});
  const review = useQuery<SubmissionRow>('t_review', {});
  const upcoming = useQuery<AssignmentRow>('t_upcoming', {});

  const fallback = queryFallback(review, 'Painel');
  if (fallback) return <>{fallback}</>;

  const dueToday = upcoming.rows.filter((a) => a.due_at && new Date(a.due_at).toDateString() === new Date().toDateString()).length;
  const students = classes.rows.reduce((n, c) => n + c.student_count, 0);
  const sortedReview = [...review.rows].sort((a, b) => (a.submitted_at ?? '').localeCompare(b.submitted_at ?? ''));
  const sortedUpcoming = [...upcoming.rows].sort((a, b) => (a.due_at ?? '').localeCompare(b.due_at ?? ''));

  return (
    <>
      <PageHeader title="Painel" subtitle="Correções pendentes e entregas próximas das suas turmas." />
      <StatGrid>
        <StatTile label="Para corrigir" value={review.rows.length} tone={review.rows.length ? 'warning' : 'neutral'} icon={<CheckSquareOutlined />} />
        <StatTile label="Entregas hoje" value={dueToday} icon={<ClockCircleOutlined />} />
        <StatTile label="Turmas" value={classes.rows.length} icon={<TeamOutlined />} />
        <StatTile label="Alunos" value={students} icon={<ReadOutlined />} />
      </StatGrid>
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel title="Para corrigir" extra={<Typography.Text type="secondary" style={{ fontSize: 13 }}>{review.rows.length} entregas</Typography.Text>}>
          {sortedReview.length ? (
            <div style={{ display: 'grid', gap: 8 }}>
              {sortedReview.map((s) => (
                <ReviewRow key={s.id} s={s} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<CheckSquareOutlined />} title="Nada para corrigir" description="Quando os alunos entregarem, as respostas aparecem aqui." />
          )}
        </Panel>
        <Panel title="Entregas próximas">
          {sortedUpcoming.length ? (
            <div style={{ display: 'grid', gap: 8 }}>
              {sortedUpcoming.map((a) => (
                <UpcomingRow key={a.id} a={a} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<ClockCircleOutlined />} title="Sem prazos próximos" description="As avaliações publicadas com entrega marcada aparecem aqui." />
          )}
        </Panel>
      </div>
    </>
  );
}
