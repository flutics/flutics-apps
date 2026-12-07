import { Button, Segmented, Table } from 'antd';
import { FormOutlined, PlusOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

const columns = [
  { title: 'Tarefa', dataIndex: 'title' },
  { title: 'Turma', dataIndex: 'class' },
  { title: 'Entrega', dataIndex: 'due' },
  { title: 'Respostas', dataIndex: 'answers' },
];

export function AssignmentsPage() {
  return (
    <>
      <PageHeader title="Tarefas" subtitle="Atividades publicadas para as turmas." extra={<Button type="primary" icon={<PlusOutlined />}>Nova tarefa</Button>} />
      <Panel padded={false}>
        <div style={{ padding: '14px 16px' }}>
          <Segmented options={['Abertas', 'Encerradas', 'Rascunhos']} defaultValue="Abertas" />
        </div>
        <Table
          columns={columns}
          dataSource={[]}
          pagination={false}
          locale={{ emptyText: <EmptyState icon={<FormOutlined />} title="Nenhuma tarefa aberta" description="As tarefas publicadas aparecem aqui, com o prazo e as respostas recebidas." /> }}
        />
      </Panel>
    </>
  );
}
