import { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { Button, Drawer, Dropdown, Form, Input, Select, Skeleton, Tag, theme } from 'antd';
import { CheckOutlined, ClockCircleOutlined, CommentOutlined, DownloadOutlined, IdcardOutlined, MessageOutlined, RobotOutlined, SearchOutlined } from '@ant-design/icons';
import { navigateApp, useQuery, useUser } from '@flutics/sdk';
import type { InboxCannedReplyRow, InboxConversationRow, InboxMessageRow } from '../flutics-ui';
import { Avatar, EmptyState, ErrorState, FormDrawer, PageHeader, PageSkeleton, Panel, Pill, StatGrid, StatTile, useBreakpoint, useOptions, useRefetchOnChange, useRun } from '../flutics-ui';
import { Composer } from '../components/Composer';
import { ContactDetails } from '../components/ContactDetails';
import { ChannelIcon } from '../components/ChannelIcon';
import { MessageAttachments } from '../components/MessageAttachments';
import { sendDraft, sendReply } from '../utils/send';
import { CHANNEL_LABEL, CONVERSATION_STATUS } from '../utils/labels';
import { exportCsv } from '../utils/exportCsv';
import { clockTime, relTime, replyWindow, slaBadge } from '../utils/time';

const FILTERS = ['all', 'unanswered', 'mine', 'unassigned', 'closed'] as const;
const FILTERS_PHONE = ['all', 'mine', 'closed'] as const;
const FILTER_LABEL: Record<Filter, string> = { all: 'All', unanswered: 'Unanswered', mine: 'Mine', unassigned: 'Unassigned', closed: 'Closed' };
type Filter = (typeof FILTERS)[number];
const CHANNELS = Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }));
const PANE_HEIGHT = 640;
const REFRESH_MS = 20_000;

/** New messages arrive from outside the app, so poll while the tab is visible. */
function usePolling(...queries: { refetch: () => unknown }[]) {
  useRefetchOnChange(...queries);
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden) queries.forEach((q) => void q.refetch());
    }, REFRESH_MS);
    return () => clearInterval(timer);
  });
}

// Unanswered first, most urgent SLA first; then most recent activity.
function byUrgency(a: InboxConversationRow, b: InboxConversationRow) {
  if (!!a.first_unanswered_at !== !!b.first_unanswered_at) return a.first_unanswered_at ? -1 : 1;
  if (a.sla_due_at && b.sla_due_at) return a.sla_due_at.localeCompare(b.sla_due_at);
  return (b.last_inbound_at ?? '').localeCompare(a.last_inbound_at ?? '');
}

// A snoozed or closed conversation shows its status, not a running deadline.
const activeSla = (c: InboxConversationRow) => (c.status === 'snoozed' || c.status === 'closed' ? null : slaBadge(c));

function QueueItem({ c, active }: { c: InboxConversationRow; active: boolean }) {
  const { token } = theme.useToken();
  const sla = activeSla(c);
  return (
    <button
      type="button"
      onClick={() => navigateApp(`/conversas/${c.id}`)}
      className="inv-rowcard"
      aria-current={active ? 'true' : undefined}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        cursor: 'pointer',
        display: 'flex',
        gap: 10,
        width: '100%',
        padding: '12px 14px',
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        background: active ? `${token.colorPrimary}12` : undefined,
        boxShadow: active ? `inset 3px 0 0 ${token.colorPrimary}` : undefined,
      }}
    >
      <Avatar name={c.participant_name} size={36} tone={c.first_unanswered_at ? 'primary' : 'neutral'} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontWeight: c.first_unanswered_at ? 650 : 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.participant_handle ?? c.participant_name}</span>
          <ChannelIcon kind={c.channel_kind} />
          <span style={{ marginLeft: 'auto', fontSize: 12, color: token.colorTextTertiary, whiteSpace: 'nowrap' }}>{c.last_inbound_at ? relTime(c.last_inbound_at) : ''}</span>
        </div>
        <div style={{ fontSize: 13, color: token.colorTextSecondary, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', margin: '2px 0 6px' }}>
          {c.kind === 'comment_thread' && <CommentOutlined style={{ marginRight: 4 }} />}
          {c.preview}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 12, color: token.colorTextTertiary }}>
          {sla ? <Pill tone={sla.tone}>{sla.label}</Pill> : <Pill tone={CONVERSATION_STATUS[c.status].tone}>{CONVERSATION_STATUS[c.status].label}</Pill>}
          {c.priority === 'high' && <Pill tone="danger" dot={false}>{t('High')}</Pill>}
          <span>{c.assignee_name ?? t('Unassigned')}</span>
        </div>
      </div>
    </button>
  );
}

function Queue({ selectedId }: { selectedId?: string }) {
  const { token } = theme.useToken();
  const user = useUser();
  const phone = useBreakpoint(767);
  const [filter, setFilter] = useState<Filter>('all');
  const [channel, setChannel] = useState<string>();
  const [search, setSearch] = useState('');
  const closed = filter === 'closed';
  const queue = useQuery<InboxConversationRow>('conversations_queue', { closed });
  usePolling(queue);
  const term = search.trim().toLowerCase();
  const match: Record<Filter, (c: InboxConversationRow) => boolean> = {
    all: () => true,
    unanswered: (c) => !!c.first_unanswered_at,
    mine: (c) => c.assignee === user?.id,
    unassigned: (c) => !c.assignee,
    closed: () => true,
  };
  const rows = queue.rows
    .filter((c) => match[filter](c) && (!channel || c.channel_kind === channel))
    .filter((c) => !term || `${c.participant_name} ${c.participant_handle ?? ''} ${c.preview ?? ''}`.toLowerCase().includes(term))
    .sort(byUrgency);
  const count = (f: Filter) => queue.rows.filter(match[f]).length;
  const filtered = Boolean(term || channel || filter !== 'all');
  const clearFilters = () => {
    setSearch('');
    setChannel(undefined);
    setFilter('all');
  };

  const counters = [
    { key: 'all' as Filter, label: t('In queue'), value: queue.rows.length },
    { key: 'unanswered' as Filter, label: t('Unanswered'), value: queue.rows.filter((c) => !!c.first_unanswered_at).length, warn: true },
    { key: 'unassigned' as Filter, label: t('Unassigned'), value: queue.rows.filter((c) => !c.assignee).length },
  ];
  const visibleFilters = phone ? FILTERS_PHONE : FILTERS;

  return (
    <Panel padded={false} style={{ minHeight: PANE_HEIGHT, overflow: 'hidden' }}>
      <div style={{ padding: 14, borderBottom: `1px solid ${token.colorBorderSecondary}`, display: 'grid', gap: 10 }}>
        {phone && !closed && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
            {counters.map((c) => (
              <button
                key={c.key}
                type="button"
                onClick={() => setFilter(c.key)}
                style={{
                  flex: '0 0 auto',
                  height: 32,
                  padding: '0 12px',
                  borderRadius: 999,
                  border: `1px solid ${filter === c.key ? token.colorPrimary : token.colorBorderSecondary}`,
                  background: filter === c.key ? `${token.colorPrimary}14` : token.colorBgContainer,
                  fontSize: 13,
                  fontWeight: filter === c.key ? 600 : 500,
                  color: token.colorText,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {c.label}{' '}
                <span style={{ color: c.warn && c.value ? token.colorWarning : token.colorTextSecondary }}>{c.value}</span>
              </button>
            ))}
          </div>
        )}
        <Input allowClear prefix={<SearchOutlined />} placeholder={t('Search conversations')} aria-label={t('Search conversations')} value={search} onChange={(e) => setSearch(e.target.value)} />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {visibleFilters.map((f) => (
            <Tag.CheckableTag key={f} checked={filter === f} onChange={() => setFilter(f)} style={{ margin: 0, padding: '2px 10px', borderRadius: 99, fontSize: 13 }}>
              {t(FILTER_LABEL[f])}
              {!closed && f !== 'closed' && queue.rows.length > 0 && ` ${count(f)}`}
            </Tag.CheckableTag>
          ))}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <Select allowClear placeholder={t('Channel: all')} options={CHANNELS} value={channel} onChange={setChannel} aria-label={t('Channel')} style={{ flex: '1 1 160px', minWidth: 0 }} />
          <Button
            size="small"
            icon={<DownloadOutlined />}
            disabled={!rows.length}
            onClick={() =>
              void exportCsv(
                'conversations.csv',
                [t('Contact'), t('User'), t('Channel'), t('Type'), t('Status'), t('Owner'), t('Last inbound message'), t('Preview')],
                rows.map((c) => [
                  c.participant_name,
                  c.participant_handle ?? '',
                  CHANNEL_LABEL[c.channel_kind],
                  c.kind === 'comment_thread' ? t('Comments') : t('Direct message'),
                  CONVERSATION_STATUS[c.status].label,
                  c.assignee_name ?? '',
                  c.last_inbound_at ?? '',
                  c.preview ?? '',
                ]),
              )
            }
          >
            {t('Export CSV')}
          </Button>
        </div>
      </div>
      {queue.error ? (
        <ErrorState description={t('Check your connection and try again.')} onRetry={() => void queue.refetch()} />
      ) : queue.loading && !queue.rows.length ? (
        <div style={{ padding: 14 }}>
          <Skeleton active avatar paragraph={{ rows: 2 }} />
          <Skeleton active avatar paragraph={{ rows: 2 }} />
          <Skeleton active avatar paragraph={{ rows: 2 }} />
        </div>
      ) : rows.length ? (
        rows.map((c) => <QueueItem key={c.id} c={c} active={c.id === selectedId} />)
      ) : (
        <EmptyState
          icon={<MessageOutlined />}
          title={filtered ? t('No conversations found') : t('No conversations')}
          description={filtered ? t('Adjust the search or filters.') : t('DMs and comments from connected channels appear here.')}
          action={filtered ? { label: t('Clear filters'), onClick: clearFilters } : undefined}
        />
      )}
    </Panel>
  );
}

function Bubble({ m, accountId, recipientId, canSend }: { m: InboxMessageRow; accountId?: string | null; recipientId?: string | null; canSend: boolean }) {
  const { token } = theme.useToken();
  const [editing, setEditing] = useState(false);
  const { runTask, busy } = useRun();
  const draftRef = useRef(crypto.randomUUID());
  const approve = (body: string) =>
    runTask('approve_draft', () => sendDraft({ messageId: m.id, accountId: accountId!, recipientId: recipientId!, body, clientRef: draftRef.current }), t('Reply sent'));
  const resend = () =>
    runTask(
      `resend_${m.id}`,
      () => sendReply({ conversationId: m.conversation_id, accountId: accountId!, recipientId: recipientId!, body: m.body, clientRef: m.client_ref! }),
      t('Reply sent'),
    );
  const meta = { fontSize: 11.5, color: token.colorTextTertiary, marginTop: 4 };
  if (m.direction === 'note') {
    return (
      <div style={{ padding: '10px 12px', borderRadius: 10, background: `${token.colorWarning}14`, border: `1px solid ${token.colorWarning}40`, fontSize: 13.5 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: token.colorWarningText, marginBottom: 2 }}>{t('Internal note')} · {m.author_name}</div>
        {m.body}
        <div style={meta}>{clockTime(m.sent_at)}</div>
      </div>
    );
  }
  const out = m.direction === 'outbound';
  const draft = m.delivery_status === 'draft';
  return (
    <div style={{ display: 'flex', justifyContent: out ? 'flex-end' : 'flex-start' }}>
      <div style={{ maxWidth: '78%' }}>
        <div
          style={{
            padding: '9px 12px',
            borderRadius: out ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
            fontSize: 14,
            lineHeight: 1.45,
            background: draft ? token.colorBgContainer : out ? token.colorPrimary : token.colorFillSecondary,
            color: out && !draft ? '#fff' : token.colorText,
            border: draft ? `1px dashed ${token.colorPrimary}` : undefined,
          }}
        >
          {draft && (
            <div style={{ fontSize: 12, fontWeight: 600, color: token.colorPrimary, marginBottom: 4 }}>
              <RobotOutlined /> {t('Agent draft · awaiting approval')}
            </div>
          )}
          {m.body}
          <MessageAttachments items={m.attachments ?? []} />
        </div>
        <div style={{ ...meta, textAlign: out ? 'right' : 'left' }}>
          {clockTime(m.sent_at)}
          {out && !draft && m.author_name ? ` · ${m.author_name}` : ''}
          {m.delivery_status === 'failed' && (
            <span style={{ color: token.colorError }} title={m.delivery_error ?? undefined}>
              {' '}
              · {t('failed')}{m.delivery_error ? `: ${m.delivery_error}` : ''}
            </span>
          )}
          {m.delivery_status === 'queued' && <span> · {t('queued for sending')}</span>}
        </div>
        {out && m.delivery_status === 'failed' && canSend && m.client_ref && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
            <Button size="small" loading={busy === `resend_${m.id}`} onClick={() => void resend()}>
              {t('Resend')}
            </Button>
          </div>
        )}
        {draft && canSend && (
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 6 }}>
            <Button size="small" onClick={() => setEditing(true)} disabled={!!busy}>
              {t('Edit')}
            </Button>
            <Button size="small" type="primary" loading={busy === 'approve_draft'} onClick={() => void approve(m.body)}>
              {t('Approve and send')}
            </Button>
          </div>
        )}
        {draft && canSend && (
          <FormDrawer<{ body: string }>
            open={editing}
            title={t('Edit draft')}
            submitLabel={t('Approve and send')}
            initialValues={{ body: m.body }}
            onClose={() => setEditing(false)}
            onSubmit={({ body }) => approve(body.trim())}
          >
            <Form.Item name="body" label={t('Reply')} rules={[{ required: true, whitespace: true, message: t('Write the reply') }]}>
              <Input.TextArea autoSize={{ minRows: 5, maxRows: 14 }} maxLength={8000} />
            </Form.Item>
          </FormDrawer>
        )}
      </div>
    </div>
  );
}

/** Assign, snooze and close: the decisions an agent makes without leaving the thread. */
function ThreadActions({ c }: { c: InboxConversationRow }) {
  const user = useUser();
  const { run, busy } = useRun();
  const team = useOptions<{ user_id: string; name: string }>('team_members', {}, (m) => ({ value: m.user_id, label: m.user_id === user?.id ? `${m.name} ${t('(me)')}` : m.name }));
  const snooze = (label: string, until: Date) => ({
    key: label,
    label,
    onClick: () => run('snooze_conversation', { conversation_id: c.id, snoozed_until: until.toISOString(), client_ref: crypto.randomUUID() }, t('Conversation snoozed')),
  });
  const at9 = (days: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(9, 0, 0, 0);
    return d;
  };
  return (
    <>
      <Select
        aria-label={t('Assignee')}
        placeholder={t('Assign')}
        allowClear
        style={{ minWidth: 170, flex: '1 1 170px', maxWidth: 240 }}
        loading={team.loading || busy === 'assign_conversation' || busy === 'unassign_conversation'}
        disabled={!!busy}
        value={c.assignee ?? undefined}
        options={team.options}
        onChange={(v) => (v ? run('assign_conversation', { conversation_id: c.id, assignee: v }, t('Conversation assigned')) : run('unassign_conversation', { id: c.id, assignee: null }, t('Assignee removed')))}
      />
      {c.status !== 'closed' && (
        <Dropdown trigger={['click']} menu={{ items: [snooze(t('For 1 hour'), new Date(Date.now() + 3600_000)), snooze(t('Until tomorrow at 9am'), at9(1)), snooze(t('For one week'), at9(7))] }}>
          <Button icon={<ClockCircleOutlined />} loading={busy === 'snooze_conversation'}>
            {t('Snooze')}
          </Button>
        </Dropdown>
      )}
      {c.status === 'closed' || c.status === 'snoozed' ? (
        <Button loading={busy === 'reopen_conversation'} onClick={() => run('reopen_conversation', { conversation_id: c.id }, t('Conversation reopened'))}>
          {t('Reopen')}
        </Button>
      ) : null}
      {c.status !== 'closed' && (
        <Button icon={<CheckOutlined />} loading={busy === 'close_conversation'} onClick={() => run('close_conversation', { conversation_id: c.id, client_ref: crypto.randomUUID() }, t('Conversation closed'))}>
          {t('Close')}
        </Button>
      )}
    </>
  );
}

function Thread({ id, mobile, onContact }: { id: string; mobile: boolean; onContact?: () => void }) {
  const { token } = theme.useToken();
  const detail = useQuery<InboxConversationRow>('conversation_detail', { conversation_id: id });
  const messages = useQuery<InboxMessageRow>('messages_list', { conversation_id: id });
  const replies = useQuery<InboxCannedReplyRow>('canned_replies_list', {});
  const c = detail.rows[0];
  const bar = { padding: '10px 18px', borderBottom: `1px solid ${token.colorBorderSecondary}` };
  usePolling(detail, messages);
  // Keep the newest message in view; the pane scrolls so the reply box stays on screen.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight });
  }, [id, messages.rows.length]);

  if (detail.error && !c) return <Panel><ErrorState title={t('Could not open the conversation')} description={t('Check your connection and try again.')} onRetry={() => void detail.refetch()} /></Panel>;
  if (detail.loading && c?.id !== id) return <Panel><Skeleton active avatar paragraph={{ rows: 8 }} /></Panel>;
  if (!c) return <Panel><EmptyState title={t('Conversation not found')} description={t('It may have been closed or removed.')} /></Panel>;

  const sla = activeSla(c);
  const win = replyWindow(c);
  const canReply = c.kind === 'dm' && (!win || win.open) && !!c.channel_external_account_id && !!c.participant_external_id;
  const quick = replies.rows.filter((r) => r.active && r.channel_kinds.includes(c.channel_kind));

  return (
    <Panel padded={false}>
      <div style={{ ...bar, display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px' }}>
        <Avatar name={c.participant_name} size={36} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, display: 'flex', gap: 6, alignItems: 'center' }}>
            {c.participant_name} <ChannelIcon kind={c.channel_kind} />
          </div>
          <div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>
            {c.kind === 'comment_thread' ? t('Comments') : t('Direct message')} · {c.participant_handle ?? CHANNEL_LABEL[c.channel_kind]}
          </div>
        </div>
        {onContact && (
          <Button icon={<IdcardOutlined />} onClick={onContact}>
            {t('Contact')}
          </Button>
        )}
      </div>
      <div style={{ ...bar, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <ThreadActions c={c} />
      </div>
      <div style={{ ...bar, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: token.colorTextSecondary }}>
        {sla ? <Pill tone={sla.tone}>{sla.label}</Pill> : <Pill tone={CONVERSATION_STATUS[c.status].tone}>{CONVERSATION_STATUS[c.status].label}</Pill>}
        {win && <span style={{ color: win.tone === 'danger' ? token.colorError : win.tone === 'warning' ? token.colorWarningText : undefined }}>{win.label}</span>}
        {c.post_ref && (
          <span>
            <CommentOutlined /> {c.post_ref}
          </span>
        )}
      </div>
      <div
        ref={scroller}
        style={{
          ...(mobile ? { minHeight: 360 } : { height: 'max(240px, calc(100vh - 430px))', overflowY: 'auto' }),
          padding: 18,
          display: 'grid',
          gap: 12,
          alignContent: 'start',
        }}
      >
        {messages.error ? (
          <ErrorState description={t('Could not load messages.')} onRetry={() => void messages.refetch()} />
        ) : messages.loading && !messages.rows.length ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : messages.rows.length ? (
          messages.rows.map((m) => <Bubble key={m.id} m={m} accountId={c.channel_external_account_id} recipientId={c.participant_external_id} canSend={canReply} />)
        ) : (
          <EmptyState title={t('No messages yet')} description={t('Conversation history and internal notes appear here.')} />
        )}
      </div>
      <div
        style={{
          padding: 12,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgContainer,
          borderRadius: '0 0 14px 14px',
          // Phone: reply box stays above the tab bar while the thread scrolls.
          ...(mobile ? { position: 'sticky' as const, bottom: 'calc(58px + env(safe-area-inset-bottom))' } : null),
        }}
      >
        <Composer key={id} conversationId={id} accountId={c.channel_external_account_id} recipientId={c.participant_external_id} canReply={canReply} quick={quick} />
      </div>
    </Panel>
  );
}

function ContactPane({ id }: { id: string }) {
  const detail = useQuery<InboxConversationRow>('conversation_detail', { conversation_id: id });
  useRefetchOnChange(detail);
  const c = detail.rows[0];
  if (detail.error && !c) return <ErrorState title={t('Could not load the contact')} onRetry={() => void detail.refetch()} />;
  if (detail.loading && c?.id !== id) return <Skeleton active paragraph={{ rows: 6 }} />;
  if (!c) return <EmptyState title={t('No contact')} />;
  return <ContactDetails c={c} />;
}

export function ConversationsPage({ conversationId }: { conversationId?: string }) {
  const mobile = useBreakpoint(767);
  const wide = !useBreakpoint(1199);
  const queueKpi = useQuery<InboxConversationRow>('conversations_queue', { closed: false });
  const unanswered = queueKpi.rows.filter((c) => c.first_unanswered_at).length;
  const unassigned = queueKpi.rows.filter((c) => !c.assignee).length;
  const breached = queueKpi.rows.filter((c) => c.sla_state === 'breached').length;
  const [contactOpen, setContactOpen] = useState(false);
  const kpiStrip =
    !conversationId && !queueKpi.error && !mobile ? (
      queueKpi.loading && !queueKpi.rows.length ? (
        <div style={{ marginBottom: 16 }}>
          <PageSkeleton />
        </div>
      ) : (
        <StatGrid>
          <StatTile label={t('In queue')} value={queueKpi.rows.length} hint={t('open conversations')} />
          <StatTile label={t('Unanswered')} value={unanswered} tone={unanswered ? 'warning' : undefined} hint={t('awaiting reply')} />
          <StatTile label={t('Unassigned')} value={unassigned} tone={unassigned ? 'primary' : undefined} hint={t('no assignee')} />
          <StatTile label={t('SLA breached')} value={breached} tone={breached ? 'danger' : undefined} hint={t('first response')} />
        </StatGrid>
      )
    ) : null;
  const sheet = conversationId && (
    <Drawer
      title={t('Contact')}
      open={contactOpen}
      onClose={() => setContactOpen(false)}
      placement={mobile ? 'bottom' : 'right'}
      height="auto"
      width={320}
      styles={mobile ? { content: { borderRadius: '16px 16px 0 0' } } : undefined}
    >
      <ContactPane id={conversationId} />
    </Drawer>
  );

  if (mobile) {
    return conversationId ? (
      <>
        <PageHeader title={t('Conversation')} back={{ to: '/', label: t('Conversations') }} />
        <Thread id={conversationId} mobile onContact={() => setContactOpen(true)} />
        {sheet}
      </>
    ) : (
      <>
        <PageHeader title={t('Conversations')} subtitle={t('DMs and comments from connected channels, with SLA and a 24-hour window.')} />
        {kpiStrip}
        <Queue />
      </>
    );
  }

  return (
    <>
      <PageHeader title={t('Conversations')} subtitle={t('DMs and comments from connected channels, with SLA and a 24-hour window.')} />
      {kpiStrip}
      <div style={{ display: 'grid', gridTemplateColumns: wide ? '340px minmax(0, 1fr) 280px' : '320px minmax(0, 1fr)', gap: 16, alignItems: 'start', minWidth: 0 }}>
        <Queue selectedId={conversationId} />
        {conversationId ? (
          <Thread id={conversationId} mobile={false} onContact={wide ? undefined : () => setContactOpen(true)} />
        ) : (
          <Panel style={{ minHeight: PANE_HEIGHT, display: 'grid', placeItems: 'center' }}>
            <EmptyState icon={<MessageOutlined />} title={t('Select a conversation')} description={t('Choose a conversation in the queue to read and reply.')} />
          </Panel>
        )}
        {wide && (
          <Panel title={t('Contact')} style={{ minHeight: PANE_HEIGHT }}>
            {conversationId ? <ContactPane id={conversationId} /> : <EmptyState title={t('No contact selected')} />}
          </Panel>
        )}
      </div>
      {sheet}
    </>
  );
}
