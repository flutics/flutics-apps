import type { ReactNode } from 'react';
import { Button, Dropdown, Input, Skeleton, theme } from 'antd';
import { DeleteOutlined, DownOutlined, EditOutlined, MoreOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import type { ActivityRow, CommentRow, IssuePriority, IssueRow } from '../data/model';
import { STATUS_TRANSITIONS } from '../data/model';
import { Avatar, EmptyState, ErrorState, Field, PageHeader, Panel, Pill, queryFallback, useBreakpoint } from '../flutics-ui';
import { PriorityIcon, StatusDot } from '../components/IssueBits';
import { AREA, PLAN, PRIORITY, STATUS } from '../utils/labels';
import { clockTime, dateLabel, relTime } from '../utils/time';
import { demo } from '../utils/demo';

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

function Properties({ issue, columns = 1 }: { issue: IssueRow; columns?: 1 | 2 }) {
  const { token } = theme.useToken();
  const children = useQuery<IssueRow>('issue_children', { parent_id: issue.id }, { enabled: issue.child_count > 0 });
  const row = (label: string, value: ReactNode) => <Field label={label}>{value}</Field>;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, gap: 14 }}>
      {row('Status', (
        <Dropdown trigger={['click']} menu={{ items: STATUS_TRANSITIONS[issue.status].map((s) => ({ key: s, label: STATUS[s].label, onClick: demo(`Mover para ${STATUS[s].label}`) })) }}>
          <button type="button" style={{ border: 0, background: 'none', padding: 0, font: 'inherit', color: 'inherit', textAlign: 'left', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <StatusDot status={issue.status} /> {STATUS[issue.status].label} <DownOutlined style={{ fontSize: 10, color: token.colorTextTertiary }} />
          </button>
        </Dropdown>
      ))}
      {row('Prioridade', <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><PriorityIcon priority={issue.priority} /> {PRIORITY[issue.priority].label}</span>)}
      {row('Responsável', issue.owner_name ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Avatar name={issue.owner_name} size={22} tone="neutral" /> {issue.owner_name}</span> : 'Sem responsável')}
      {row('Área', <Pill tone="neutral" dot={false}>{AREA[issue.area]}</Pill>)}
      {row('Plano', issue.plan ? PLAN[issue.plan] : '—')}
      {row('Sprint', issue.sprint_name ?? 'Sem sprint')}
      {row('Estimativa', issue.estimate != null ? `${issue.estimate} pontos` : '—')}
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

function Comments({ issueKey }: { issueKey: string }) {
  const { token } = theme.useToken();
  const comments = useQuery<CommentRow>('issue_comments', { issue_key: issueKey });
  return (
    <Panel title={comments.loading || comments.error ? 'Comentários' : `Comentários (${comments.rows.length})`}>
      <div style={{ display: 'grid', gap: 14 }}>
        {comments.error ? <ErrorState onRetry={() => void comments.refetch()} /> : comments.loading && <Skeleton active />}
        {comments.rows.map((c) => (
          <div key={c.id} style={{ display: 'flex', gap: 10 }}>
            <Avatar name={c.author_name} size={30} tone="neutral" />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontWeight: 600, fontSize: 13.5 }}>{c.author_name}</span>
                <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{relTime(c.created_at)}</span>
              </div>
              <div style={{ fontSize: 14, lineHeight: 1.5, marginTop: 2 }}>{c.body}</div>
            </div>
          </div>
        ))}
        {!comments.rows.length && !comments.loading && !comments.error && <div style={{ fontSize: 13, color: token.colorTextSecondary }}>Nenhum comentário ainda.</div>}
        <div style={{ display: 'grid', gap: 8, borderTop: `1px solid ${token.colorBorderSecondary}`, paddingTop: 14 }}>
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} placeholder="Escreva um comentário" aria-label="Novo comentário" />
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="primary" onClick={demo('Comentar')}>Comentar</Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}

function Activity({ issueKey }: { issueKey: string }) {
  const { token } = theme.useToken();
  const activity = useQuery<ActivityRow>('issue_activity', { issue_key: issueKey });
  if (activity.error) return <Panel title="Atividade"><ErrorState onRetry={() => void activity.refetch()} /></Panel>;
  if (activity.loading) return <Panel title="Atividade"><Skeleton active /></Panel>;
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
  const fallback = queryFallback(detail, 'Issue');
  if (fallback) return <>{fallback}</>;
  const issue = detail.rows[0];
  if (!issue) return <><PageHeader title="Issue" back={{ to: '/lista', label: 'Lista' }} /><Panel><EmptyState title="Issue não encontrada" description="Ela pode ter sido removida." /></Panel></>;

  const description = (
    <Panel>
      <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: 'pre-wrap', maxWidth: '70ch' }}>
        {issue.description ?? <span style={{ opacity: 0.6 }}>Sem descrição.</span>}
      </div>
    </Panel>
  );
  const main = (
    <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
      {description}
      {mobile && <Panel title="Detalhes"><Properties issue={issue} columns={2} /></Panel>}
      <Comments issueKey={issueKey} />
      <Activity issueKey={issueKey} />
    </div>
  );

  return (
    <>
      <PageHeader
        eyebrow={issue.issue_key}
        title={issue.title}
        subtitle={<span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}><Pill tone={STATUS[issue.status].tone}>{STATUS[issue.status].label}</Pill>{issue.plan && <span>{PLAN[issue.plan]}</span>}</span>}
        back={{ to: '/lista', label: 'Lista' }}
        extra={
          <>
            <Dropdown trigger={['click']} menu={{ items: STATUS_TRANSITIONS[issue.status].map((s) => ({ key: s, label: `Mover para ${STATUS[s].label}`, onClick: demo(`Mover para ${STATUS[s].label}`) })) }}>
              <Button>Mover <DownOutlined /></Button>
            </Dropdown>
            <Button icon={<EditOutlined />} onClick={demo('Editar issue')}>Editar</Button>
            <Dropdown trigger={['click']} menu={{ items: [{ key: 'del', icon: <DeleteOutlined />, danger: true, label: 'Excluir issue', onClick: demo('Excluir issue') }] }}>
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
