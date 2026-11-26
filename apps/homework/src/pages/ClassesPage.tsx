import { Button } from 'antd';
import { PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): list of the teacher's classes. */
export function ClassesPage() {
  return (
    <>
      <PageHeader
        title="Turmas"
        subtitle="Suas turmas, com alunos matriculados e avaliações."
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            Nova turma
          </Button>
        }
      />
      <Panel padded={false}>
        <EmptyState icon={<TeamOutlined />} title="Nenhuma turma" description="Crie uma turma para começar a lançar avaliações." />
      </Panel>
    </>
  );
}
