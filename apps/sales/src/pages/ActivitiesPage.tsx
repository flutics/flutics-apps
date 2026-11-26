import { useState } from 'react';
import { Button, Select, Space, Table, theme } from 'antd';
import { PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { ACTIVITY_KIND_LABEL } from '../utils/labels';

const TABS = [
  { key: 'open', label: 'Abertas' },
  { key: 'today', label: 'Hoje' },
  { key: 'overdue', label: 'Atrasadas' },
  { key: 'done', label: 'Concluídas' },
];

// Columns follow SalesActivityRow (sales.activities).
const COLUMNS = [
  { title: 'Tipo', dataIndex: 'kind' },
  { title: 'Assunto', dataIndex: 'subject' },
  { title: 'Empresa', dataIndex: 'account_name' },
  { title: 'Contato', dataIndex: 'contact_name' },
  { title: 'Prazo', dataIndex: 'due_at' },
  { title: 'Concluída em', dataIndex: 'done_at' },
  { title: 'Responsável', dataIndex: 'owner_name' },
];

export function ActivitiesPage() {
  const { token } = theme.useToken();
  const [tab, setTab] = useState('open');
  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Atividades"
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            Nova atividade
          </Button>
        }
      />
      <ListSegmentTabs tabs={TABS} active={tab} onChange={setTab} />
      <Space wrap>
        <Select
          allowClear
          placeholder="Tipo: todos"
          style={{ minWidth: 160 }}
          options={Object.entries(ACTIVITY_KIND_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <Select allowClear placeholder="Responsável: todos" style={{ minWidth: 180 }} options={[]} />
      </Space>
      <Panel padded={false}>
        <Table
          rowKey="id"
          columns={COLUMNS}
          dataSource={[]}
          pagination={false}
          scroll={{ x: 820 }}
          locale={{
            // antd paints the empty cell in disabled text; restore normal text for the EmptyState.
            emptyText: (
              <div style={{ color: token.colorText }}>
                <EmptyState icon={<ScheduleOutlined />} title="Nenhuma atividade" description="Ligações, visitas, e-mails e tarefas registrados em empresas e contatos aparecem aqui." />
              </div>
            ),
          }}
        />
      </Panel>
    </Space>
  );
}
