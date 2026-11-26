import { Button } from 'antd';
import { ApiOutlined, PlusOutlined } from '@ant-design/icons';
import { PageHeader } from '../flutics-ui';
import { EmptyTable } from '../components/EmptyTable';

// Columns follow InboxChannelRow (inbox.channels); the access token lives in the vault, never here.
const COLUMNS = [
  { title: 'Canal', dataIndex: 'kind' },
  { title: 'Nome', dataIndex: 'name' },
  { title: 'Conta', dataIndex: 'external_account_id' },
  { title: 'Status', dataIndex: 'status' },
  { title: 'Último evento', dataIndex: 'last_event_at' },
];

export function ChannelsPage() {
  return (
    <>
      <PageHeader
        title="Canais"
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            Conectar canal
          </Button>
        }
      />
      <EmptyTable columns={COLUMNS} icon={<ApiOutlined />} title="Nenhum canal conectado" description="Conecte uma conta do Instagram, uma página do Facebook ou um número do WhatsApp." />
    </>
  );
}
