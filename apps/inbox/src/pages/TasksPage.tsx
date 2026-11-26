import { Button, Segmented, Table, theme } from 'antd';
import { CheckSquareOutlined, PlusOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

const COLUMNS = [
  { title: 'Tarefa', dataIndex: 'subject' },
  { title: 'Conversa', dataIndex: 'conversation' },
  { title: 'Responsável', dataIndex: 'owner_name' },
  { title: 'Prazo', dataIndex: 'due_at' },
  { title: 'Status', dataIndex: 'status' },
];

export function TasksPage() {
  const { token } = theme.useToken();
  return (
    <>
      <PageHeader
        title="Tarefas"
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            Nova tarefa
          </Button>
        }
      />
      <Segmented options={['Abertas', 'Hoje', 'Atrasadas', 'Concluídas']} style={{ marginBottom: 14 }} />
      <Panel padded={false}>
        <Table
          rowKey="id"
          columns={COLUMNS}
          dataSource={[]}
          pagination={false}
          scroll={{ x: 640 }}
          locale={{
            // antd paints the empty cell in disabled text; restore normal text for the EmptyState.
            emptyText: (
              <div style={{ color: token.colorText }}>
                <EmptyState icon={<CheckSquareOutlined />} title="Nenhuma tarefa" description="Tarefas criadas a partir das conversas aparecem aqui." />
              </div>
            ),
          }}
        />
      </Panel>
    </>
  );
}
