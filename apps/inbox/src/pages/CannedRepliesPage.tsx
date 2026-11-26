import { Button, Typography, theme } from 'antd';
import { PlusOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { InboxCannedReplyRow } from '../flutics-ui';
import { PageHeader, Pill, queryFallback } from '../flutics-ui';
import { ChannelIcon } from '../components/ChannelIcon';
import { DataTable } from '../components/DataTable';

const Channels = ({ kinds }: { kinds: string[] }) => (
  <span style={{ display: 'inline-flex', gap: 8 }}>
    {kinds.map((k) => (
      <ChannelIcon key={k} kind={k} />
    ))}
  </span>
);
const Active = ({ on }: { on: boolean }) => <Pill tone={on ? 'success' : 'neutral'}>{on ? 'Ativa' : 'Inativa'}</Pill>;

// Columns follow inbox.canned_replies: title, body, channel_kinds, active.
export function CannedRepliesPage() {
  const { token } = theme.useToken();
  const list = useQuery<InboxCannedReplyRow>('canned_replies_list', {});
  const fallback = queryFallback(list, 'Respostas prontas');
  if (fallback) return fallback;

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
      <DataTable
        rows={list.rows}
        empty={{ icon: <ThunderboltOutlined />, title: 'Nenhuma resposta pronta', description: 'Crie respostas para perguntas frequentes, como prazo, frete e catálogo.' }}
        columns={[
          { title: 'Título', dataIndex: 'title', width: 200, render: (v: string) => <strong style={{ fontWeight: 550 }}>{v}</strong> },
          { title: 'Texto', dataIndex: 'body', render: (v: string) => <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0 }}>{v}</Typography.Paragraph> },
          { title: 'Canais', dataIndex: 'channel_kinds', width: 120, render: (v: string[]) => <Channels kinds={v} /> },
          { title: 'Status', dataIndex: 'active', width: 110, render: (v: boolean) => <Active on={v} /> },
        ]}
        card={(r) => (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontWeight: 600 }}>{r.title}</strong>
              <Active on={r.active} />
            </div>
            <div style={{ fontSize: 13, color: token.colorTextSecondary, margin: '4px 0 6px' }}>{r.body}</div>
            <Channels kinds={r.channel_kinds} />
          </>
        )}
      />
    </>
  );
}
