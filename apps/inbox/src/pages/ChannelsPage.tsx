import { useState } from 'react';
import { Alert, Button, Form, Input, Select, theme } from 'antd';
import { ApiOutlined, PlusOutlined } from '@ant-design/icons';
import { action, toast, useQuery } from '@flutics/sdk';
import type { InboxChannelRow } from '../flutics-ui';
import { FormDrawer, PageHeader, Pill, StatGrid, StatTile, blankToNull, notifyChanged, queryFallback, useBreakpoint, useRefetchOnChange, useRun } from '../flutics-ui';
import { ChannelIcon } from '../components/ChannelIcon';
import { DataTable } from '../components/DataTable';
import { CHANNEL_LABEL, CHANNEL_STATUS } from '../utils/labels';
import { relTime } from '../utils/time';

const Status = ({ s }: { s: string }) => <Pill tone={CHANNEL_STATUS[s]?.tone}>{CHANNEL_STATUS[s]?.label ?? s}</Pill>;
type Values = Pick<InboxChannelRow, 'kind' | 'name' | 'external_account_id' | 'secret_name' | 'status'>;

// Columns follow inbox.channels; secret_name is a vault reference and is never listed.
export function ChannelsPage() {
  const { token } = theme.useToken();
  const list = useQuery<InboxChannelRow>('channels_list', {});
  useRefetchOnChange(list);
  const [editing, setEditing] = useState<{ record?: InboxChannelRow } | null>(null);
  const { run, busy } = useRun();
  const narrow = useBreakpoint(480);
  const fallback = queryFallback(list, 'Canais');
  if (fallback) return fallback;
  const broken = list.rows.filter((c) => c.status === 'error');
  const active = list.rows.filter((c) => c.status === 'active').length;
  const paused = list.rows.filter((c) => c.status === 'paused').length;
  const record = editing?.record;
  const add = { label: 'Adicionar canal', onClick: () => setEditing({}) };

  return (
    <>
      <PageHeader
        title="Canais"
        subtitle="Mensagens chegam pelo webhook da Meta configurado no servidor."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={add.onClick}>
            Adicionar canal
          </Button>
        }
      />
      <StatGrid>
        <StatTile label="Ativos" value={active} tone={active ? 'success' : undefined} hint="recebendo eventos" />
        <StatTile label="Pausados" value={paused} hint="reconexão manual" />
        <StatTile label="Com erro" value={broken.length} tone={broken.length ? 'danger' : undefined} hint="verifique tokens" />
        <StatTile label="Total" value={list.rows.length} />
      </StatGrid>
      {broken.map((c) => {
        const markActive = (
          <Button size="small" loading={busy === c.id} onClick={() => run('reconnect_channel', { channel_id: c.id }, 'Canal marcado como ativo', c.id)}>
            Marcar como ativo
          </Button>
        );
        const detail = `Último evento ${c.last_event_at ? relTime(c.last_event_at) : 'desconhecido'}. Corrija o token na Meta e marque o canal como ativo.`;
        return (
          <Alert
            key={c.id}
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message={`${CHANNEL_LABEL[c.kind]} ${c.name} parou de receber mensagens`}
            description={
              narrow ? (
                <>
                  {detail}
                  <div style={{ marginTop: 12 }}>{markActive}</div>
                </>
              ) : (
                detail
              )
            }
            action={narrow ? undefined : markActive}
          />
        );
      })}
      <DataTable
        rows={list.rows}
        onOpen={(r) => setEditing({ record: r })}
        empty={{ icon: <ApiOutlined />, title: 'Nenhum canal cadastrado', description: 'Cadastre uma conta do Instagram, uma página do Facebook ou um número do WhatsApp.', action: add }}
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
              {CHANNEL_LABEL[c.kind]}, último evento {c.last_event_at ? relTime(c.last_event_at) : '—'}
            </div>
          </>
        )}
      />
      <FormDrawer<Values>
        open={!!editing}
        recordId={record?.id}
        title={record ? 'Editar canal' : 'Adicionar canal'}
        submitLabel={record ? 'Salvar alterações' : 'Adicionar canal'}
        onClose={() => setEditing(null)}
        initialValues={
          record
            ? { kind: record.kind, name: record.name, external_account_id: record.external_account_id, secret_name: record.secret_name, status: record.status }
            : { kind: 'instagram', status: 'active' }
        }
        onSubmit={async (v, id) => {
          await action('save_channel', { id, ...blankToNull(v) });
          toast('Canal salvo');
          notifyChanged();
        }}
      >
        <Form.Item name="kind" label="Plataforma" rules={[{ required: true }]}>
          <Select options={Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="name" label="Nome" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={120} placeholder="@minhaloja" />
        </Form.Item>
        <Form.Item name="external_account_id" label="Id da conta na Meta" rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={128} />
        </Form.Item>
        <Form.Item
          name="secret_name"
          label="Nome do segredo no cofre"
          extra="Informe só o nome. O token é cadastrado em Settings, Secrets, e nunca aqui."
          rules={[{ required: true, whitespace: true }, { pattern: /^[A-Za-z0-9._/-]+$/, message: 'Use letras, números, ponto, barra ou hífen' }]}
        >
          <Input maxLength={200} placeholder="inbox/instagram" />
        </Form.Item>
        <Form.Item name="status" label="Situação">
          <Select options={Object.entries(CHANNEL_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
        </Form.Item>
      </FormDrawer>
    </>
  );
}
