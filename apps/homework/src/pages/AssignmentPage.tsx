import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): one assignment — its questions and the submissions to grade. */
export function AssignmentPage({ assignmentId }: { assignmentId: string }) {
  void assignmentId;
  return (
    <>
      <PageHeader title="Avaliação" subtitle="Questões e entregas dos alunos." back={{ to: '/turmas', label: 'Turma' }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 16, alignItems: 'start' }}>
        <Panel title="Questões">
          <EmptyState title="Nenhuma questão" description="Adicione questões de texto, múltipla escolha ou áudio." />
        </Panel>
        <Panel title="Entregas">
          <EmptyState title="Sem entregas" description="As entregas dos alunos aparecem aqui para correção." />
        </Panel>
      </div>
    </>
  );
}
