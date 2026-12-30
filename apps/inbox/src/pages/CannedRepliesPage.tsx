import { useState } from 'react';
import { t } from '../i18n';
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
const Active = ({ on }: { on: boolean }) => <Pill tone={on ? 'success' : 'neutral'}>{on ? t('Active') : t('Inactive')}</Pill>;
type Values = Pick<InboxCannedReplyRow, 'title' | 'body' | 'channel_kinds' | 'active'>;

// Columns follow inbox.canned_replies: title, body, channel_kinds, active.
export function CannedRepliesPage() {
  const { token } = theme.useToken();
  const list = useQuery<InboxCannedReplyRow>('canned_replies_list', {});
  useRefetchOnChange(list);
  const [editing, setEditing] = useState<{ record?: InboxCannedReplyRow } | null>(null);
  const fallback = queryFallback(list, t('Canned replies'));
  if (fallback) return fallback;
  const record = editing?.record;
  const create = { label: t('New reply'), onClick: () => setEditing({}) };
  const activeCount = list.rows.filter((r) => r.active).length;

  return (
    <>
      <PageHeader
        title={t('Canned replies')}
        subtitle={t('Reusable texts to answer DMs and comments.')}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={create.onClick}>
            {t('New reply')}
          </Button>
        }
      />
      <StatGrid>
        <StatTile label={t('Active')} value={activeCount} tone={activeCount ? 'success' : undefined} hint={t('available in the composer')} />
        <StatTile label={t('Inactive')} value={list.rows.length - activeCount} hint={t('archived')} />
        <StatTile label={t('Total')} value={list.rows.length} />
      </StatGrid>
      <DataTable
        rows={list.rows}
        onOpen={(r) => setEditing({ record: r })}
        empty={{ icon: <ThunderboltOutlined />, title: t('No canned replies'), description: t('Create replies for common questions such as lead time, freight, and catalog.'), action: create }}
        columns={[
          { title: t('Title'), dataIndex: 'title', width: 200, render: (v: string) => <Typography.Link strong>{v}</Typography.Link> },
          { title: t('Text'), dataIndex: 'body', render: (v: string) => <Typography.Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0 }}>{v}</Typography.Paragraph> },
          { title: t('Channels'), dataIndex: 'channel_kinds', width: 120, render: (v: string[]) => <Channels kinds={v} /> },
          { title: t('Status'), dataIndex: 'active', width: 110, render: (v: boolean) => <Active on={v} /> },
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
        title={record ? t('Edit reply') : t('New reply')}
        submitLabel={record ? t('Save changes') : t('Create reply')}
        onClose={() => setEditing(null)}
        initialValues={record ? { title: record.title, body: record.body, channel_kinds: record.channel_kinds, active: record.active } : { channel_kinds: ['instagram', 'facebook', 'whatsapp'], active: true }}
        onSubmit={async (v, id) => {
          await action('save_canned_reply', { id, ...blankToNull(v) });
          toast(record ? t('Reply updated') : t('Reply created'));
          notifyChanged();
        }}
      >
        <Form.Item name="title" label={t('Title')} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={120} autoFocus />
        </Form.Item>
        <Form.Item name="body" label={t('Text')} rules={[{ required: true, whitespace: true }]}>
          <Input.TextArea autoSize={{ minRows: 4, maxRows: 12 }} maxLength={4000} />
        </Form.Item>
        <Form.Item name="channel_kinds" label={t('Channels')} rules={[{ required: true, type: 'array', min: 1, message: t('Choose at least one channel') }]}>
          <Checkbox.Group options={Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }))} />
        </Form.Item>
        <Form.Item name="active" label={t('Available in support')} valuePropName="checked">
          <Switch />
        </Form.Item>
      </FormDrawer>
    </>
  );
}
