import { Alert, Button, theme } from 'antd';
import { ApiOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { InboxChannelRow } from '../flutics-ui';
import { PageHeader, Pill, queryFallback } from '../flutics-ui';
import { ChannelIcon } from '../components/ChannelIcon';
import { DataTable } from '../components/DataTable';
import { CHANNEL_LABEL, CHANNEL_STATUS } from '../utils/labels';
import { relTime } from '../utils/time';

const Status = ({ s }: { s: string }) => <Pill tone={CHANNEL_STATUS[s]?.tone}>{CHANNEL_STATUS[s]?.label ?? s}</Pill>;

// Columns follow inbox.channels; secret_name is a vault reference and is never shown.
export function ChannelsPage() {
  const { token } = theme.useToken();
  const list = useQuery<InboxChannelRow>('channels_list', {});
  const fallback = queryFallback(list, 'Canais');
  if (fallback) return fallback;
  const broken = list.rows.filter((c) => c.status === 'error');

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
      {broken.map((c) => (
        <Alert
          key={c.id}
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={`${CHANNEL_LABEL[c.kind]} ${c.name} parou de receber mensagens`}
          description={`Último evento ${c.last_event_at ? relTime(c.last_event_at) : 'desconhecido'}. Reconecte o canal para voltar a receber DMs.`}
          action={<Button size="small">Reconectar</Button>}
        />
      ))}
      <DataTable
        rows={list.rows}
        empty={{ icon: <ApiOutlined />, title: 'Nenhum canal conectado', description: 'Conecte uma conta do Instagram, uma página do Facebook ou um número do WhatsApp.' }}
        columns={[
          {
            title: 'Canal',
            dataIndex: 'kind',
            render: (v: string) => (
              <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                <ChannelIcon kind={v} /> {CHANNEL_LABEL[v]}
              </span>
            ),
          },
          { title: 'Nome', dataIndex: 'name', render: (v: string) => <strong style={{ fontWeight: 550 }}>{v}</strong> },
          { title: 'Conta', dataIndex: 'external_account_id', render: (v: string) => <span style={{ color: token.colorTextSecondary }}>{v}</span> },
          { title: 'Status', dataIndex: 'status', render: (v: string) => <Status s={v} /> },
          { title: 'Último evento', dataIndex: 'last_event_at', render: (v: string | null) => (v ? relTime(v) : '—') },
        ]}
        card={(c) => (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', fontWeight: 600 }}>
                <ChannelIcon kind={c.kind} /> {c.name}
              </span>
              <Status s={c.status} />
            </div>
            <div style={{ fontSize: 13, color: token.colorTextSecondary, marginTop: 4 }}>
              {CHANNEL_LABEL[c.kind]} · último evento {c.last_event_at ? relTime(c.last_event_at) : '—'}
            </div>
          </>
        )}
      />
    </>
  );
}
