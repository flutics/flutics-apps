import { ReadOutlined } from '@ant-design/icons';
import { EmptyState, Panel } from '../../flutics-ui';
import { StudentShell } from '../../layout/StudentShell';

/** Skeleton (stage 1): the student's list of assignments, opened from a link. */
export function StudentAssignmentsPage() {
  return (
    <StudentShell title="Minhas tarefas">
      <Panel padded={false}>
        <EmptyState icon={<ReadOutlined />} title="Nenhuma tarefa" description="As tarefas da sua turma aparecem aqui quando forem publicadas." />
      </Panel>
    </StudentShell>
  );
}
