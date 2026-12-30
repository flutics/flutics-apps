import { t } from '../i18n';
import { useState } from 'react';
import { Alert, Button, Checkbox, Segmented, Select, Space, Table, theme } from 'antd';
import { EditOutlined, PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import { Link, action, toast, useQuery } from '@flutics/sdk';
import { localizedList, useRefetchOnChange, useRun, type SalesActivityRow } from '../flutics-ui';
import { ActivityForm } from '../components/crmForms';
import { ActivityKind } from '../components/ActivityKind';
import { ActivityCalendar, type CalendarView } from '../components/ActivityCalendar';
import { ActivityEditDrawer, type EditableActivity } from '../components/ActivityEditDrawer';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { MetricStrip } from '../components/MetricStrip';
import { useActivityColumns } from '../components/relatedColumns';
import { EmptyState, PageHeader, Panel, RowCard, queryFallback } from '../components/ui';
import { inActivityTab, isOverdue, type ActivityTab } from '../domain/activities';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { ACTIVITY_KIND_LABEL, formatDateTimeShort } from '../utils/labels';

const TABS: { key: ActivityTab; label: string }[] = localizedList([
  { key: 'open', label: 'Open' },
  { key: 'today', label: 'Today' },
  { key: 'overdue', label: 'Late' },
  { key: 'done', label: 'Completed' },
]);

type View = 'list' | CalendarView;

type ReminderRow = { id: string; message: string; read_at: string | null };

/** Today's reminders for the signed-in person (written by the weekday schedule); one click clears them. */
function RemindersPanel() {
  const reminders = useQuery<ReminderRow>('reminders_list', { limit: 20 });
  useRefetchOnChange(reminders);
  const unread = reminders.rows.filter((r) => !r.read_at);
  if (!unread.length) return null;
  return (
    <Alert
      type="info"
      showIcon
      message={unread.length === 1 ? t('{{n}} reminder', { n: unread.length }) : t('{{n}} reminders', { n: unread.length })}
      description={
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {unread.slice(0, 8).map((r) => (
            <li key={r.id}>{r.message}</li>
          ))}
        </ul>
      }
      action={
        <Button
          size="small"
          onClick={async () => {
            try {
              await action('read_reminders', {});
              await reminders.refetch();
            } catch (e) {
              toast(e instanceof Error ? e.message : t('Unable to set reminders.'), 'error');
            }
          }}
        >
          {t('Mark as read')}
        </Button>
      }
    />
  );
}

export function ActivitiesPage({ initialView = 'list' }: { initialView?: View }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [view, setView] = useState<View>(initialView);
  const [tab, setTab] = useState<ActivityTab>('open');
  const [kind, setKind] = useState<string>();
  const [owner, setOwner] = useState<string>();
  const query = useQuery<SalesActivityRow>('activities_list', {});
  const [editing, setEditing] = useState<EditableActivity | null>(null);
  const list = query;
  const columns = useActivityColumns(true);
  const [creating, setCreating] = useState(false);
  const { run, busy } = useRun();
  useRefetchOnChange(query);

  const now = new Date();
  const counts = Object.fromEntries(TABS.map((t) => [t.key, list.rows.filter((r) => inActivityTab(r, t.key, now)).length]));
  const rows = list.rows.filter((r) => inActivityTab(r, tab, now) && (!kind || r.kind === kind) && (!owner || r.owner_name === owner));
  const owners = [...new Set(list.rows.map((r) => r.owner_name).filter(Boolean))] as string[];

  const fallback = queryFallback(query, t('Activities'));
  if (fallback) return fallback;

  const empty = (
    <EmptyState
      icon={<ScheduleOutlined />}
      title={list.rows.length ? t('Nothing on this list') : t('No activity')}
      description={list.rows.length ? t('Adjust the filters or choose another tab.') : t('Record calls, visits, emails and tasks.')}
      action={list.rows.length ? undefined : { label: t('New activity'), onClick: () => setCreating(true) }}
    />
  );

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title={t('Activities')}
        subtitle={t('Calls, visits, emails and tasks from the sales team.')}
        extra={
          <>
            <Segmented
              value={view}
              onChange={(v) => setView(v as View)}
              options={[{ value: 'list', label: t('List') }, { value: 'week', label: t('Week') }, { value: 'month', label: t('Month') }]}
            />
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              {t('New activity')}
            </Button>
          </>
        }
      />
      {view === 'list' && (
        <MetricStrip
          compact={mobile}
          items={[
            { label: t('Open'), value: counts.open },
            { label: t('Today'), value: counts.today },
            { label: t('Late'), value: counts.overdue, emphasize: counts.overdue ? 'danger' : 'default' },
            { label: t('Completed'), value: counts.done },
          ]}
        />
      )}
      <RemindersPanel />
      {view !== 'list' ? (
        <ActivityCalendar rows={query.rows} view={view} onOpen={setEditing} />
      ) : (
        <>
      <ListSegmentTabs tabs={TABS.map((t) => ({ key: t.key, label: counts[t.key] ? `${t.label} · ${counts[t.key]}` : t.label }))} active={tab} onChange={(k) => setTab(k as ActivityTab)} />
      <Space wrap>
        <Select allowClear placeholder={t('Type: all')} style={{ minWidth: 160 }} value={kind} onChange={setKind} options={Object.entries(ACTIVITY_KIND_LABEL).map(([value, label]) => ({ value, label }))} />
        <Select allowClear placeholder={t('Responsible: everyone')} style={{ minWidth: 180 }} value={owner} onChange={setOwner} options={owners.map((o) => ({ value: o, label: o }))} />
      </Space>
      {mobile ? (
        rows.length ? (
          <div style={{ display: 'grid', gap: 8 }}>
            {rows.map((r) => (
              <RowCard key={r.id} onClick={() => setEditing(r)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, fontSize: 12.5, color: token.colorTextSecondary }}>
                  <ActivityKind kind={r.kind} />
                  <span style={{ color: isOverdue(r, now) ? token.colorError : undefined }}>{r.done_at ? t('Completed {{date}}', { date: formatDateTimeShort(r.done_at) }) : formatDateTimeShort(r.due_at)}</span>
                </div>
                <div style={{ fontWeight: 600, margin: '4px 0 2px' }}>
                  <Checkbox
                    checked={!!r.done_at}
                    disabled={!!busy}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => run('set_activity_done', { id: r.id, done_at: e.target.checked ? new Date().toISOString() : null })}
                  >
                    {r.subject}
                  </Checkbox>
                </div>
                <div style={{ fontSize: 13, color: token.colorTextSecondary }}>
                  {r.account_id ? <Link to={`/empresas/${r.account_id}`}>{r.account_name}</Link> : '—'}
                  {r.contact_name ? ` · ${r.contact_name}` : ''} · {r.owner_name ?? '—'}
                </div>
              </RowCard>
            ))}
          </div>
        ) : (
          <Panel>{empty}</Panel>
        )
      ) : (
        <Panel padded={false} style={{ overflow: 'hidden' }}>
          <Table
            rowKey="id"
            columns={[
              ...columns.slice(0, 4),
              { title: t('Contact'), dataIndex: 'contact_name', render: (v: string | null) => v ?? '—' },
              ...columns.slice(4),
              { title: '', key: 'edit', width: 56, render: (_, r) => <Button type="text" aria-label={t('Edit {{subject}}', { subject: r.subject })} icon={<EditOutlined />} onClick={() => setEditing(r)} /> },
            ]}
            dataSource={rows}
            pagination={false}
            locale={{ emptyText: <div style={{ color: token.colorText }}>{empty}</div> }}
          />
        </Panel>
      )}
        </>
      )}
      <ActivityForm open={creating} onClose={() => setCreating(false)} />
      <ActivityEditDrawer record={editing} onClose={() => setEditing(null)} />
    </Space>
  );
}
