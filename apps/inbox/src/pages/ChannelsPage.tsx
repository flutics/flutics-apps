import { useState } from 'react';
import { t } from '../i18n';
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
  const fallback = queryFallback(list, t('Channels'));
  if (fallback) return fallback;
  const broken = list.rows.filter((c) => c.status === 'error');
  const active = list.rows.filter((c) => c.status === 'active').length;
  const paused = list.rows.filter((c) => c.status === 'paused').length;
  const record = editing?.record;
  const add = { label: t('Add channel'), onClick: () => setEditing({}) };

  return (
    <>
      <PageHeader
        title={t('Channels')}
        subtitle={t('Messages arrive through the Meta webhook configured on the server.')}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={add.onClick}>
            {t('Add channel')}
          </Button>
        }
      />
      <StatGrid>
        <StatTile label={t('Active')} value={active} tone={active ? 'success' : undefined} hint={t('receiving events')} />
        <StatTile label={t('Paused')} value={paused} hint={t('manual reconnect')} />
        <StatTile label={t('With errors')} value={broken.length} tone={broken.length ? 'danger' : undefined} hint={t('check tokens')} />
        <StatTile label={t('Total')} value={list.rows.length} />
      </StatGrid>
      {broken.map((c) => {
        const markActive = (
          <Button size="small" loading={busy === c.id} onClick={() => run('reconnect_channel', { channel_id: c.id }, t('Channel marked as active'), c.id)}>
            {t('Mark as active')}
          </Button>
        );
        const detail = t('Last event {{time}}. Fix the token on Meta and mark the channel as active.', { time: c.last_event_at ? relTime(c.last_event_at) : t('unknown') });
        return (
          <Alert
            key={c.id}
            type="error"
            showIcon
            style={{ marginBottom: 16 }}
            message={t('{{channel}} {{name}} stopped receiving messages', { channel: CHANNEL_LABEL[c.kind], name: c.name })}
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
        empty={{ icon: <ApiOutlined />, title: t('No channels yet'), description: t('Add an Instagram account, a Facebook page, or a WhatsApp number.'), action: add }}
        columns={[
          {
            title: t('Channel'),
            dataIndex: 'kind',
            render: (v: string) => (
              <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
                <ChannelIcon kind={v} /> {CHANNEL_LABEL[v]}
              </span>
            ),
          },
          { title: t('Name'), dataIndex: 'name', render: (v: string) => <strong style={{ fontWeight: 550 }}>{v}</strong> },
          { title: t('Account'), dataIndex: 'external_account_id', render: (v: string) => <span style={{ color: token.colorTextSecondary }}>{v}</span> },
          { title: t('Status'), dataIndex: 'status', render: (v: string) => <Status s={v} /> },
          { title: t('Last event'), dataIndex: 'last_event_at', render: (v: string | null) => (v ? relTime(v) : '—') },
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
              {t('{{channel}}, last event {{time}}', { channel: CHANNEL_LABEL[c.kind], time: c.last_event_at ? relTime(c.last_event_at) : '—' })}
            </div>
          </>
        )}
      />
      <FormDrawer<Values>
        open={!!editing}
        recordId={record?.id}
        title={record ? t('Edit channel') : t('Add channel')}
        submitLabel={record ? t('Save changes') : t('Add channel')}
        onClose={() => setEditing(null)}
        initialValues={
          record
            ? { kind: record.kind, name: record.name, external_account_id: record.external_account_id, secret_name: record.secret_name, status: record.status }
            : { kind: 'instagram', status: 'active' }
        }
        onSubmit={async (v, id) => {
          await action('save_channel', { id, ...blankToNull(v) });
          toast(t('Channel saved'));
          notifyChanged();
        }}
      >
        <Form.Item name="kind" label={t('Platform')} rules={[{ required: true }]}>
          <Select options={Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="name" label={t('Name')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={120} placeholder="@minhaloja" />
        </Form.Item>
        <Form.Item name="external_account_id" label={t('Meta account ID')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={128} />
        </Form.Item>
        <Form.Item
          name="secret_name"
          label={t('Vault secret name')}
          extra={t('Enter only the name. The token is stored in Settings, Secrets, and never here.')}
          rules={[{ required: true, whitespace: true }, { pattern: /^[A-Za-z0-9._/-]+$/, message: t('Use letters, numbers, dot, slash, or hyphen') }]}
        >
          <Input maxLength={200} placeholder="inbox/instagram" />
        </Form.Item>
        <Form.Item name="status" label={t('Status')}>
          <Select options={Object.entries(CHANNEL_STATUS).map(([value, s]) => ({ value, label: s.label }))} />
        </Form.Item>
      </FormDrawer>
    </>
  );
}
