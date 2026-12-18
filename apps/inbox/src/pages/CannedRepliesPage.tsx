import { useState } from 'react';
import { Button, Checkbox, Form, Input, Switch, Typography, theme } from 'antd';
import { PlusOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { action, toast, useQuery } from '@flutics/sdk';
import type { InboxCannedReplyRow } from '../flutics-ui';
import { FormDrawer, PageHeader, Pill, StatGrid, StatTile, blankToNull, notifyChanged, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { ChannelIcon } from '../components/ChannelIcon';
import { DataTable } from '../components/DataTable';
import { CHANNEL_LABEL } from '../utils/labels';

const Channels = ({ kinds }: { kinds: string[] }) => (
  <span style={{ display: 'inline-flex', gap: 8 }}>
    {kinds.map((k) => (
      <ChannelIcon key={k} kind={k} />
    ))}
  </span>
);
const Active = ({ on }: { on: boolean }) => <Pill tone={on ? 'success' : 'neutral'}>{on ? 'Ativa' : 'Inativa'}</Pill>;
type Values = Pick<InboxCannedReplyRow, 'title' | 'body' | 'channel_kinds' | 'active'>;

// Columns follow inbox.canned_replies: title, body, channel_kinds, active.
export function CannedRepliesPage() {
  const { token } = theme.useToken();
  const list = useQuery<InboxCannedReplyRow>('canned_replies_list', {});
  useRefetchOnChange(list);
  const [editing, setEditing] = useState<{ record?: InboxCannedReplyRow } | null>(null);
  const fallback = queryFallback(list, 'Respostas prontas');
  if (fallback) return fallback;
  const record = editing?.record;
  const create = { label: 'Nova resposta', onClick: () => setEditing({}) };
  const activeCount = list.rows.filter((r) => r.active).length;

  return (
    <>
      <PageHeader
        title="Respostas prontas"
        subtitle="Textos reutilizáveis para responder DMs e comentários."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={create.onClick}>
            Nova resposta
          </Button>
        }
      />
      <StatGrid>
        <StatTile label="Ativas" value={activeCount} tone={activeCount ? 'success' : undefined} hint="disponíveis no composer" />
        <StatTile label="Inativas" value={list.rows.length - activeCount} hint="arquivadas" />
        <StatTile label="Total" value={list.rows.length} />
      </StatGrid>
      <DataTable
        rows={list.rows}
        onOpen={(r) => setEditing({ record: r })}
        empty={{ icon: <ThunderboltOutlined />, title: 'Nenhuma resposta pronta', description: 'Crie respostas para perguntas frequentes, como prazo, frete e catálogo.', action: create }}
        columns={[
          { title: 'Título', dataIndex: 'title', width: 200, render: (v: string) => <Typography.Link strong>{v}</Typography.Link> },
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
      <FormDrawer<Values>
        open={!!editing}
        recordId={record?.id}
        title={record ? 'Editar resposta' : 'Nova resposta'}
        submitLabel={record ? 'Salvar alterações' : 'Criar resposta'}
        onClose={() => setEditing(null)}
        initialValues={record ? { title: record.title, body: record.body, channel_kinds: record.channel_kinds, active: record.active } : { channel_kinds: ['instagram', 'facebook', 'whatsapp'], active: true }}
        onSubmit={async (v, id) => {
          await action('save_canned_reply', { id, ...blankToNull(v) });
          toast(record ? 'Resposta atualizada' : 'Resposta criada');
          notifyChanged();
        }}
      >
        <Form.Item name="title" label="Título" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={120} autoFocus />
        </Form.Item>
        <Form.Item name="body" label="Texto" rules={[{ required: true, whitespace: true }]}>
          <Input.TextArea autoSize={{ minRows: 4, maxRows: 12 }} maxLength={4000} />
        </Form.Item>
        <Form.Item name="channel_kinds" label="Canais" rules={[{ required: true, type: 'array', min: 1, message: 'Escolha ao menos um canal' }]}>
          <Checkbox.Group options={Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="active" label="Disponível no atendimento" valuePropName="checked">
          <Switch />
        </Form.Item>
      </FormDrawer>
    </>
  );
}
