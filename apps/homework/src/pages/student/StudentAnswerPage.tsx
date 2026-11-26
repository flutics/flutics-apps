import { EmptyState, Panel } from '../../flutics-ui';
import { StudentShell } from '../../layout/StudentShell';

/** Skeleton (stage 1): the student answers one assignment, question by question. */
export function StudentAnswerPage({ assignmentId }: { assignmentId: string }) {
  void assignmentId;
  return (
    <StudentShell title="Tarefa">
      <Panel>
        <EmptyState title="Questões" description="As questões da tarefa aparecem aqui, uma de cada vez." />
      </Panel>
    </StudentShell>
  );
}
