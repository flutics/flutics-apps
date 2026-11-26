import { Button } from 'antd';
import { PlusOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { PageHeader } from '../flutics-ui';
import { EmptyTable } from '../components/EmptyTable';

// shortcut: canned_replies columns are not detailed in the v1 plan; align these headers when they are.
const COLUMNS = [
  { title: 'Nome', dataIndex: 'title' },
  { title: 'Mensagem', dataIndex: 'body' },
];

export function CannedRepliesPage() {
  return (
    <>
      <PageHeader
        title="Respostas prontas"
        subtitle="Textos reutilizáveis para responder DMs e comentários."
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            Nova resposta
          </Button>
        }
      />
      <EmptyTable columns={COLUMNS} icon={<ThunderboltOutlined />} title="Nenhuma resposta pronta" description="Crie respostas para perguntas frequentes, como prazo, frete e catálogo." />
    </>
  );
}
