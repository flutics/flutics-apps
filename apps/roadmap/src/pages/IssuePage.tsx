import { useEffect, useState, type ReactNode } from 'react';
import { App, Button, Dropdown, Input, Popconfirm, Skeleton, theme } from 'antd';
import { DeleteOutlined, DownOutlined, EditOutlined, MoreOutlined } from '@ant-design/icons';
import { action, navigateApp, useQuery } from '@flutics/sdk';
import type { ActivityRow, CommentRow, IssuePriority, IssueRow, SprintRow } from '../data/model';
import { STATUS_TRANSITIONS } from '../data/model';
import { Avatar, EmptyState, ErrorState, Field, InlineField, PageHeader, Panel, Pill, notifyChanged, queryFallback, useBreakpoint, useOptions, useRefetchOnChange } from '../flutics-ui';
import { PriorityIcon, StatusDot } from '../components/IssueBits';
import { AREA, PLAN, PRIORITY, STATUS, options } from '../utils/labels';
import { clockTime, dateLabel, relTime } from '../utils/time';
import { useApp } from '../state/app';

const FIELD: Record<string, string> = { priority: 'prioridade', sprint: 'sprint', estimate: 'estimativa', area: 'área', plan: 'plano', owner: 'responsável', title: 'título' };

function activityText(a: ActivityRow): string {
  if (a.kind === 'status_change') return `moveu de ${a.from_status ? STATUS[a.from_status].label : '—'} para ${a.to_status ? STATUS[a.to_status].label : '—'}`;
  if (a.kind === 'field_change') {
    const field = FIELD[a.field_name ?? ''] ?? a.field_name;
    const value = (v: string) => (a.field_name === 'priority' ? (PRIORITY[v as IssuePriority]?.label ?? v) : v);
    if (a.old_value == null) return `definiu ${field}: ${a.new_value != null ? value(a.new_value) : '—'}`;
    if (a.new_value == null) return `removeu ${field}: ${value(a.old_value)}`;
    return `alterou ${field} de ${value(a.old_value)} para ${value(a.new_value)}`;
  }
  return 'comentou';
}

function useMoveItems(issue: IssueRow) {
  const { run } = useApp();
  return (prefix: string) =>
    STATUS_TRANSITIONS[issue.status].map((status) => ({
      key: status,
      label: `${prefix}${STATUS[status].label}`,
      onClick: () => void run('move_issue', { id: issue.id, status }, `Movida para ${STATUS[status].label}.`),
    }));
}

/** One `update_issue` field for an InlineField; rejects so the field rolls back. */
const saveIssueField = (id: string, field: string) => async (value: unknown) => {
  await action('update_issue', { id, [field]: value });
  notifyChanged();
};

function Properties({ issue, columns = 1 }: { issue: IssueRow; columns?: 1 | 2 }) {
  const { token } = theme.useToken();
  const children = useQuery<IssueRow>('issue_children', { parent_id: issue.id }, { enabled: issue.child_count > 0 });
  useRefetchOnChange(children);
  const move = useMoveItems(issue);
  const { boards, people } = useApp();
  const board = boards.rows.find((b) => b.id === issue.board_id);
  const owners = people.rows.filter((p) => board?.members.includes(p.id) || p.id === issue.owner_id).map((p) => ({ value: p.id, label: p.name }));
  const sprints = useOptions<SprintRow>('list_sprints', { board_id: issue.board_id }, (x) => ({ value: x.id, label: x.name }));
  const save = (field: string) => saveIssueField(issue.id, field);
  const row = (label: string, value: ReactNode) => <Field label={label}>{value}</Field>;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 14 }}>
      {row('Status', (
        <Dropdown trigger={['click']} menu={{ items: move('') }}>
          <button type="button" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <StatusDot status={issue.status} /> {STATUS[issue.status].label} <DownOutlined style={{ fontSize: 10, color: token.colorTextTertiary }} />
          </button>
        </Dropdown>
      ))}
      {row('Prioridade', <InlineField kind="select" label="Prioridade" value={issue.priority} options={options(PRIORITY)} onSave={save('priority')} render={(v: IssuePriority) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><PriorityIcon priority={v} /> {PRIORITY[v].label}</span>} />)}
      {row('Responsável', <InlineField kind="select" label="Responsável" showSearch allowClear value={issue.owner_id} options={owners} placeholder="Sem responsável" onSave={save('owner_id')} render={() => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Avatar name={issue.owner_name ?? ''} size={22} tone="neutral" /> {issue.owner_name}</span>} />)}
      {row('Área', <InlineField kind="select" label="Área" value={issue.area} options={options(AREA)} onSave={save('area')} />)}
      {row('Plano', <InlineField kind="select" label="Plano" allowClear value={issue.plan} options={options(PLAN)} onSave={save('plan')} />)}
      {row('Sprint', <InlineField kind="select" label="Sprint" allowClear value={issue.sprint_id} options={sprints.options} placeholder="Sem sprint" onSave={save('sprint_id')} render={() => issue.sprint_name} />)}
      {row('Estimativa', <InlineField kind="number" label="Estimativa" integer max={100} value={issue.estimate} suffix="pontos" onSave={save('estimate')} />)}
      {row('Etiquetas', issue.labels.length ? <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{issue.labels.map((l) => <Pill key={l} tone="neutral" dot={false}>{l}</Pill>)}</span> : '—')}
      {issue.child_count > 0 && <div style={{ gridColumn: '1 / -1' }}>{row('Sub-issues', (
        <div style={{ display: 'grid', gap: 6 }}>
          {children.rows.map((c) => (
            <button key={c.id} type="button" onClick={() => navigateApp(`/issue/${c.issue_key}`)} style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <StatusDot status={c.status} /> <span style={{ color: token.colorTextSecondary, fontVariantNumeric: 'tabular-nums' }}>{c.issue_key}</span> {c.title}
            </button>
          ))}
        </div>
      ))}</div>}
    </div>
  );
}

function Comment({ comment: c }: { comment: CommentRow }) {
  const { token } = theme.useToken();
  const { run, busy } = useApp();
  const [draft, setDraft] = useState<string | null>(null);
  const saveEdit = async () => {
    if (await run('update_comment', { id: c.id, body: draft!.trim() })) setDraft(null);
  };
  return (
    <div style={{ display: 'flex', gap: 10 }}>
      <Avatar name={c.author_name} size={30} tone="neutral" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontWeight: 600, fontSize: 13.5 }}>{c.author_name}</span>
          <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{relTime(c.created_at)}</span>
          {c.mine && draft === null && (
            <span style={{ marginLeft: 'auto', display: 'inline-flex' }}>
              <Button type="text" size="small" icon={<EditOutlined />} aria-label="Editar comentário" onClick={() => setDraft(c.body)} />
              <Popconfirm title="Excluir comentário?" okText="Excluir" cancelText="Voltar" okButtonProps={{ danger: true }} onConfirm={() => run('delete_comment', { id: c.id }, 'Comentário excluído.')}>
                <Button type="text" size="small" icon={<DeleteOutlined />} aria-label="Excluir comentário" />
              </Popconfirm>
            </span>
          )}
        </div>
        {draft === null ? (
          <div style={{ fontSize: 14, lineHeight: 1.5, marginTop: 2, whiteSpace: 'pre-wrap' }}>{c.body}</div>
        ) : (
          <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
            <Input.TextArea autoSize={{ minRows: 2, maxRows: 8 }} maxLength={4000} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Texto do comentário" autoFocus />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <Button size="small" onClick={() => setDraft(null)}>Cancelar</Button>
              <Button size="small" type="primary" loading={busy === 'update_comment'} disabled={!draft.trim()} onClick={saveEdit}>Salvar</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Comments({ issue }: { issue: IssueRow }) {
  const { token } = theme.useToken();
  const { run, busy } = useApp();
  const comments = useQuery<CommentRow>('issue_comments', { issue_key: issue.issue_key });
  useRefetchOnChange(comments);
  const [body, setBody] = useState('');
  const send = async () => {
    if (await run('add_comment', { issue_id: issue.id, body: body.trim() })) setBody('');
  };
  return (
    <Panel title={comments.loading || comments.error ? 'Comentários' : `Comentários (${comments.rows.length})`}>
      <div style={{ display: 'grid', gap: 14 }}>
        {comments.error ? <ErrorState onRetry={() => void comments.refetch()} /> : comments.loading && !comments.data && <Skeleton active />}
        {comments.rows.map((c) => (
          <Comment key={c.id} comment={c} />
        ))}
        {!comments.rows.length && !comments.loading && !comments.error && <div style={{ fontSize: 13, color: token.colorTextSecondary }}>Nenhum comentário ainda.</div>}
        <div style={{ display: 'grid', gap: 8, borderTop: `1px solid ${token.colorBorderSecondary}`, paddingTop: 14 }}>
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Escreva um comentário" aria-label="Novo comentário" />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="primary" loading={busy === 'add_comment'} disabled={!body.trim()} onClick={send}>Comentar</Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function Activity({ issueKey }: { issueKey: string }) {
  const { token } = theme.useToken();
  const activity = useQuery<ActivityRow>('issue_activity', { issue_key: issueKey });
  useRefetchOnChange(activity);
  if (activity.error) return <Panel title="Atividade"><ErrorState onRetry={() => void activity.refetch()} /></Panel>;
  if (activity.loading && !activity.data) return <Panel title="Atividade"><Skeleton active /></Panel>;
  if (!activity.rows.length) return null;
  return (
    <Panel title="Atividade">
      <div style={{ display: 'grid', gap: 12 }}>
        {activity.rows.map((a) => (
          <div key={a.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', fontSize: 13 }}>
            <span style={{ width: 7, height: 7, borderRadius: 99, background: token.colorTextTertiary, flexShrink: 0, transform: 'translateY(-1px)' }} />
            <div style={{ flex: 1, display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: '2px 12px' }}>
              <span><strong style={{ fontWeight: 600 }}>{a.actor_name}</strong> {activityText(a)}</span>
              <span style={{ color: token.colorTextSecondary, whiteSpace: 'nowrap' }}>{dateLabel(a.created_at)} {clockTime(a.created_at)}</span>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

export function IssuePage({ issueKey }: { issueKey: string }) {
  const mobile = useBreakpoint(900);
  const detail = useQuery<IssueRow>('issue_detail', { issue_key: issueKey });
  useRefetchOnChange(detail);
  const fallback = queryFallback({ ...detail, loading: detail.loading && !detail.data }, 'Issue');
  if (fallback) return <>{fallback}</>;
  const issue = detail.rows[0];
  if (!issue) return <><PageHeader title="Issue" back={{ to: '/lista', label: 'Lista' }} /><Panel><EmptyState title="Issue não encontrada" description="Ela foi removida ou está em um quadro do qual você não faz parte." /></Panel></>;

  return <IssueView issue={issue} mobile={mobile} />;
}

function IssueView({ issue, mobile }: { issue: IssueRow; mobile: boolean }) {
  const { edit, run, setBoardId } = useApp();
  // A deep link can open another board's issue; the header and "Nova issue" follow it.
  useEffect(() => setBoardId(issue.board_id), [issue.board_id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { modal } = App.useApp();
  const move = useMoveItems(issue);
  const remove = () =>
    modal.confirm({
      title: `Excluir ${issue.issue_key}?`,
      content: 'A issue sai do quadro, da lista e do sprint.',
      okText: 'Excluir',
      cancelText: 'Voltar',
      okButtonProps: { danger: true },
      onOk: async () => {
        if (await run('delete_issue', { id: issue.id }, 'Issue excluída.')) navigateApp('/lista', '', true);
      },
    });
  const description = (
    <Panel>
      <div style={{ fontSize: 14, lineHeight: 1.6, maxWidth: '70ch' }}>
        <InlineField kind="text" multiline label="Descrição" value={issue.description} maxLength={8000} placeholder="Sem descrição. Clique para adicionar." onSave={saveIssueField(issue.id, 'description')} />
      </div>
    </Panel>
  );
  const main = (
    <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
      {description}
      {mobile && <Panel title="Detalhes"><Properties issue={issue} columns={2} /></Panel>}
      <Comments issue={issue} />
      <Activity issueKey={issue.issue_key} />
    </div>
  );

  return (
    <>
      <PageHeader
        eyebrow={issue.issue_key}
        title={<InlineField kind="text" label="Título" required maxLength={200} value={issue.title} onSave={saveIssueField(issue.id, 'title')} />}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Pill tone={STATUS[issue.status].tone}>{STATUS[issue.status].label}</Pill>{issue.plan && <span>{PLAN[issue.plan]}</span>}</span>}
        back={{ to: '/lista', label: 'Lista' }}
        extra={
          <>
            <Dropdown trigger={['click']} menu={{ items: move('Mover para ') }}>
              <Button>Mover <DownOutlined /></Button>
            </Dropdown>
            <Button icon={<EditOutlined />} onClick={() => edit({ kind: 'issue', issue })}>Etiquetas e pai</Button>
            <Dropdown trigger={['click']} menu={{ items: [{ key: 'del', icon: <DeleteOutlined />, danger: true, label: 'Excluir issue', onClick: remove }] }}>
              <Button icon={<MoreOutlined />} aria-label="Mais ações" />
            </Dropdown>
          </>
        }
      />
      {mobile ? (
        main
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 16, alignItems: 'start' }}>
          {main}
          <Panel title="Detalhes"><Properties issue={issue} /></Panel>
        </div>
      )}
    </>
  );
}
