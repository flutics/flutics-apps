import { useState } from 'react';
import { Button, Drawer, Dropdown, Input, Select, Skeleton, Tag, Typography, theme } from 'antd';
import { CommentOutlined, IdcardOutlined, MessageOutlined, RobotOutlined, SendOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { navigateApp, useQuery, useUser } from '@flutics/sdk';
import type { InboxCannedReplyRow, InboxConversationRow, InboxMessageRow, InboxParticipantRow } from '../flutics-ui';
import { Avatar, EmptyState, ErrorState, Field, PageHeader, Panel, Pill, useBreakpoint } from '../flutics-ui';
import { ChannelIcon } from '../components/ChannelIcon';
import { CHANNEL_LABEL, CONVERSATION_STATUS, salesHref } from '../utils/labels';
import { clockTime, relTime, replyWindow, slaBadge } from '../utils/time';

const FILTERS = ['Todas', 'Sem resposta', 'Minhas', 'Não atribuídas'] as const;
type Filter = (typeof FILTERS)[number];
const CHANNELS = Object.entries(CHANNEL_LABEL).map(([value, label]) => ({ value, label }));
const PANE_HEIGHT = 640;

// Unanswered first, most urgent SLA first; then most recent activity.
function byUrgency(a: InboxConversationRow, b: InboxConversationRow) {
  if (!!a.first_unanswered_at !== !!b.first_unanswered_at) return a.first_unanswered_at ? -1 : 1;
  if (a.sla_due_at && b.sla_due_at) return a.sla_due_at.localeCompare(b.sla_due_at);
  return (b.last_inbound_at ?? '').localeCompare(a.last_inbound_at ?? '');
}

function QueueItem({ c, active }: { c: InboxConversationRow; active: boolean }) {
  const { token } = theme.useToken();
  const sla = slaBadge(c);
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
          {c.priority === 'high' && <Pill tone="danger" dot={false}>Alta</Pill>}
          <span>{c.assignee_name ?? 'Não atribuída'}</span>
        </div>
      </div>
    </button>
  );
}

function Queue({ selectedId }: { selectedId?: string }) {
  const { token } = theme.useToken();
  const user = useUser();
  const [filter, setFilter] = useState<Filter>('Todas');
  const [channel, setChannel] = useState<string>();
  const queue = useQuery<InboxConversationRow>('conversations_queue', {});
  const match: Record<Filter, (c: InboxConversationRow) => boolean> = {
    Todas: () => true,
    'Sem resposta': (c) => !!c.first_unanswered_at,
    Minhas: (c) => c.assignee_name === user?.name,
    'Não atribuídas': (c) => !c.assignee_name,
  };
  const rows = queue.rows.filter((c) => match[filter](c) && (!channel || c.channel_kind === channel)).sort(byUrgency);
  const count = (f: Filter) => queue.rows.filter(match[f]).length;

  return (
    <Panel padded={false} style={{ minHeight: PANE_HEIGHT, overflow: 'hidden' }}>
      <div style={{ padding: 14, borderBottom: `1px solid ${token.colorBorderSecondary}`, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {FILTERS.map((f) => (
            <Tag.CheckableTag key={f} checked={filter === f} onChange={() => setFilter(f)} style={{ margin: 0, padding: '2px 10px', borderRadius: 99, fontSize: 13 }}>
              {f}
              {queue.rows.length > 0 && ` · ${count(f)}`}
            </Tag.CheckableTag>
          ))}
        </div>
        <Select allowClear placeholder="Canal: todos" options={CHANNELS} value={channel} onChange={setChannel} aria-label="Canal" />
      </div>
      {queue.error ? (
        <ErrorState description="Verifique sua conexão e tente novamente." onRetry={() => void queue.refetch()} />
      ) : queue.loading ? (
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
          title={queue.rows.length ? 'Nada neste filtro' : 'Nenhuma conversa'}
          description={queue.rows.length ? 'Troque o filtro ou o canal.' : 'DMs e comentários dos canais conectados aparecem aqui.'}
        />
      )}
    </Panel>
  );
}

function Bubble({ m }: { m: InboxMessageRow }) {
  const { token } = theme.useToken();
  const meta = { fontSize: 11.5, color: token.colorTextTertiary, marginTop: 4 };
  if (m.direction === 'note') {
    return (
      <div style={{ padding: '10px 12px', borderRadius: 10, background: `${token.colorWarning}14`, border: `1px solid ${token.colorWarning}40`, fontSize: 13.5 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: token.colorWarningText, marginBottom: 2 }}>Nota interna · {m.author_name}</div>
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
              <RobotOutlined /> Rascunho do agente · aguardando aprovação
            </div>
          )}
          {m.body}
        </div>
        <div style={{ ...meta, textAlign: out ? 'right' : 'left' }}>
          {clockTime(m.sent_at)}
          {out && !draft && m.author_name ? ` · ${m.author_name}` : ''}
          {m.delivery_status === 'failed' && <span style={{ color: token.colorError }}> · falhou</span>}
        </div>
        {draft && (
          <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', marginTop: 6 }}>
            <Button size="small">Editar</Button>
            <Button size="small" type="primary">
              Aprovar e enviar
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function ContactDetails({ c }: { c: InboxConversationRow }) {
  const { token } = theme.useToken();
  const participant = useQuery<InboxParticipantRow>('participant_detail', { participant_id: c.participant_id });
  const p = participant.rows[0];
  const link = (path: string, label: string) => <Typography.Link href={salesHref(path)}>{label}</Typography.Link>;
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Avatar name={c.participant_name} size={44} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{c.participant_name}</div>
          <div style={{ fontSize: 13, color: token.colorTextSecondary }}>
            <ChannelIcon kind={c.channel_kind} /> {c.participant_handle ?? CHANNEL_LABEL[c.channel_kind]}
          </div>
        </div>
      </div>
      <Field label="Contato em Vendas">{c.sales_contact_id ? link(`/contatos/${c.sales_contact_id}`, c.sales_contact_name ?? 'Abrir contato') : '—'}</Field>
      <Field label="Empresa">{c.sales_account_id ? link(`/empresas/${c.sales_account_id}`, c.sales_account_name ?? 'Abrir empresa') : '—'}</Field>
      <Field label="Oportunidade">{c.sales_opportunity_id ? link('/pipeline', c.sales_opportunity_title ?? 'Abrir no pipeline') : '—'}</Field>
      <Field label="Responsável">{c.assignee_name ?? 'Não atribuída'}</Field>
      <Field label="Etiquetas">{c.tags.length ? c.tags.map((t) => <Tag key={t}>{t}</Tag>) : '—'}</Field>
      {p && <Field label={c.channel_kind === 'instagram' ? 'IGSID' : 'PSID'}>{p.external_id}</Field>}
      <div style={{ display: 'grid', gap: 8 }}>
        {!c.sales_contact_id && <Button block type="primary">Criar contato em Vendas</Button>}
        {!c.sales_opportunity_id && <Button block>Criar oportunidade</Button>}
      </div>
    </div>
  );
}

function Thread({ id, mobile, onContact }: { id: string; mobile: boolean; onContact?: () => void }) {
  const { token } = theme.useToken();
  const detail = useQuery<InboxConversationRow>('conversation_detail', { conversation_id: id });
  const messages = useQuery<InboxMessageRow>('messages_list', { conversation_id: id });
  const replies = useQuery<InboxCannedReplyRow>('canned_replies_list', {});
  const c = detail.rows[0];
  const bar = { padding: '10px 18px', borderBottom: `1px solid ${token.colorBorderSecondary}` };

  if (detail.error) return <Panel><ErrorState title="Não foi possível abrir a conversa" description="Verifique sua conexão e tente novamente." onRetry={() => void detail.refetch()} /></Panel>;
  if (detail.loading) return <Panel><Skeleton active avatar paragraph={{ rows: 8 }} /></Panel>;
  if (!c) return <Panel><EmptyState title="Conversa não encontrada" description="Ela pode ter sido encerrada ou removida." /></Panel>;

  const sla = slaBadge(c);
  const win = replyWindow(c);
  const canReply = !win || win.open;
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
            {c.kind === 'comment_thread' ? 'Comentários' : 'Mensagem direta'} · {c.participant_handle ?? CHANNEL_LABEL[c.channel_kind]}
          </div>
        </div>
        {onContact && (
          <Button icon={<IdcardOutlined />} onClick={onContact}>
            Contato
          </Button>
        )}
        {!mobile && <Button>Encerrar</Button>}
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
      <div style={{ minHeight: mobile ? 360 : PANE_HEIGHT - 196, padding: 18, display: 'grid', gap: 12, alignContent: 'start' }}>
        {messages.error ? (
          <ErrorState description="Não foi possível carregar as mensagens." onRetry={() => void messages.refetch()} />
        ) : messages.loading ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : messages.rows.length ? (
          messages.rows.map((m) => <Bubble key={m.id} m={m} />)
        ) : (
          <EmptyState title="Nenhuma mensagem ainda" description="O histórico da conversa e as notas internas aparecem aqui." />
        )}
      </div>
      <div
        style={{
          display: 'flex',
          gap: 8,
          padding: 12,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgContainer,
          borderRadius: '0 0 14px 14px',
          // Phone: reply box stays above the tab bar while the thread scrolls.
          ...(mobile ? { position: 'sticky' as const, bottom: 'calc(58px + env(safe-area-inset-bottom))' } : null),
        }}
      >
        <Dropdown disabled={!canReply || !quick.length} menu={{ items: quick.map((r) => ({ key: r.id, label: r.title })) }} trigger={['click']}>
          <Button icon={<ThunderboltOutlined />} aria-label="Respostas prontas" />
        </Dropdown>
        <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} placeholder={canReply ? 'Escreva uma resposta' : 'Janela encerrada: aguarde o cliente escrever'} aria-label="Resposta" disabled={!canReply} />
        <Button type="primary" icon={<SendOutlined />} aria-label="Enviar" disabled={!canReply} />
      </div>
    </Panel>
  );
}

function ContactPane({ id }: { id: string }) {
  const detail = useQuery<InboxConversationRow>('conversation_detail', { conversation_id: id });
  const c = detail.rows[0];
  if (detail.error) return <ErrorState title="Não foi possível carregar o contato" onRetry={() => void detail.refetch()} />;
  if (detail.loading) return <Skeleton active paragraph={{ rows: 6 }} />;
  if (!c) return <EmptyState title="Sem contato" />;
  return <ContactDetails c={c} />;
}

export function ConversationsPage({ conversationId }: { conversationId?: string }) {
  const mobile = useBreakpoint(767);
  const wide = !useBreakpoint(1199);
  const [contactOpen, setContactOpen] = useState(false);
  const sheet = conversationId && (
    <Drawer
      title="Contato"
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
        <PageHeader title="Conversa" back={{ to: '/', label: 'Conversas' }} />
        <Thread id={conversationId} mobile onContact={() => setContactOpen(true)} />
        {sheet}
      </>
    ) : (
      <>
        <PageHeader title="Conversas" />
        <Queue />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Conversas" />
      <div style={{ display: 'grid', gridTemplateColumns: wide ? '340px minmax(0, 1fr) 280px' : '320px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <Queue selectedId={conversationId} />
        {conversationId ? (
          <Thread id={conversationId} mobile={false} onContact={wide ? undefined : () => setContactOpen(true)} />
        ) : (
          <Panel style={{ minHeight: PANE_HEIGHT, display: 'grid', placeItems: 'center' }}>
            <EmptyState icon={<MessageOutlined />} title="Selecione uma conversa" description="Escolha uma conversa na fila para ler e responder." />
          </Panel>
        )}
        {wide && (
          <Panel title="Contato" style={{ minHeight: PANE_HEIGHT }}>
            {conversationId ? <ContactPane id={conversationId} /> : <EmptyState title="Sem contato selecionado" />}
          </Panel>
        )}
      </div>
      {sheet}
    </>
  );
}
