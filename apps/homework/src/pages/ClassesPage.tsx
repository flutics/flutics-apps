import { Button } from 'antd';
import { PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

export function ClassesPage() {
  return (
    <>
      <PageHeader title="Turmas" subtitle="Suas turmas e os alunos de cada uma." extra={<Button type="primary" icon={<PlusOutlined />}>Nova turma</Button>} />
      <Panel>
        <EmptyState icon={<TeamOutlined />} title="Nenhuma turma ainda" description="Crie uma turma para convidar alunos e publicar tarefas." action={{ label: 'Nova turma', onClick: () => {} }} />
      </Panel>
    </>
  );
}
