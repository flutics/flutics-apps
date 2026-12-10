import { RightOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import { navigateApp, useQuery } from '@flutics/sdk';
import type { AssignmentRow, SubmissionStatus } from '../../data/model';
import { EmptyState, ErrorState, PageSkeleton, Panel, Pill } from '../../flutics-ui';
import { StudentShell } from '../../layout/StudentShell';
import { dueBadge } from '../../utils/time';

type MyStatus = SubmissionStatus | 'not_started';
type StudentAssignment = AssignmentRow & { my_status: MyStatus; my_score: number | null };

const STATUS: Record<MyStatus, { label: string; tone: 'neutral' | 'warning' | 'info' | 'success'; cta: string }> = {
  not_started: { label: 'A fazer', tone: 'neutral', cta: 'Começar' },
  in_progress: { label: 'Em andamento', tone: 'warning', cta: 'Continuar' },
  submitted: { label: 'Entregue', tone: 'info', cta: 'Ver' },
  graded: { label: 'Corrigida', tone: 'success', cta: 'Ver' },
};

function AssignmentItem({ a }: { a: StudentAssignment }) {
  const { token } = theme.useToken();
  const st = STATUS[a.my_status];
  const due = dueBadge(a.due_at);
  const showScore = a.my_status === 'graded' && a.grades_released && a.my_score != null;
  return (
    <button
      type="button"
      onClick={() => navigateApp(`/aluno/${a.id}`)}
      className="inv-rowcard"
      style={{ all: 'unset', boxSizing: 'border-box', cursor: 'pointer', display: 'block', width: '100%', padding: '14px 16px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{a.title}</div>
          <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginBottom: 8 }}>{a.class_name}</div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            {showScore ? <Pill tone="success">Nota {a.my_score}/{a.total_points}</Pill> : <Pill tone={st.tone}>{st.label}</Pill>}
            {due && a.my_status !== 'submitted' && a.my_status !== 'graded' && <Pill tone={due.tone} dot={false}>{due.label}</Pill>}
          </div>
        </div>
        <RightOutlined style={{ color: token.colorTextTertiary }} />
      </div>
    </button>
  );
}

export function StudentAssignmentsPage() {
  const q = useQuery<StudentAssignment>('s_assignments', {});
  const pending = q.rows.filter((a) => a.my_status === 'not_started' || a.my_status === 'in_progress');
  const done = q.rows.filter((a) => a.my_status === 'submitted' || a.my_status === 'graded');

  return (
    <StudentShell title="Minhas tarefas">
      {q.error ? (
        <Panel>
          <ErrorState description="Verifique sua conexão e tente novamente." onRetry={() => void q.refetch()} />
        </Panel>
      ) : q.loading ? (
        <PageSkeleton />
      ) : q.rows.length ? (
        <div style={{ display: 'grid', gap: 16 }}>
          {pending.length > 0 && (
            <Panel title="Para fazer" padded={false}>
              {pending.map((a) => (
                <AssignmentItem key={a.id} a={a} />
              ))}
            </Panel>
          )}
          {done.length > 0 && (
            <Panel title="Concluídas" padded={false}>
              {done.map((a) => (
                <AssignmentItem key={a.id} a={a} />
              ))}
            </Panel>
          )}
        </div>
      ) : (
        <Panel>
          <EmptyState title="Nenhuma tarefa" description="As tarefas da sua turma aparecem aqui quando forem publicadas." />
        </Panel>
      )}
    </StudentShell>
  );
}
