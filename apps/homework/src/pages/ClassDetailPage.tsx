import { Tabs } from 'antd';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): one class — assignments, students and voter-style access links. */
export function ClassDetailPage({ classId }: { classId: string }) {
  void classId;
  return (
    <>
      <PageHeader title="Turma" subtitle="Avaliações, alunos e links de acesso." back={{ to: '/turmas', label: 'Turmas' }} />
      <Panel padded={false}>
        <div style={{ padding: '4px 18px 0' }}>
          <Tabs
            items={[
              { key: 'avaliacoes', label: 'Avaliações', children: <EmptyState title="Avaliações da turma" description="As avaliações criadas para esta turma aparecem aqui." /> },
              { key: 'alunos', label: 'Alunos', children: <EmptyState title="Alunos matriculados" description="Matricule alunos para liberar o acesso." /> },
              { key: 'links', label: 'Links de acesso', children: <EmptyState title="Links do aluno" description="Gere um link por aluno para que respondam pelo celular." /> },
            ]}
          />
        </div>
      </Panel>
    </>
  );
}
