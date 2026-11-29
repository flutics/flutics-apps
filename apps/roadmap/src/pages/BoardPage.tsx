import { useEffect, useState } from 'react';
import { Button, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { toast, useQuery } from '@flutics/sdk';
import { STATUS_TRANSITIONS, type IssueRow, type IssueStatus } from '../data/model';
import { EmptyState, ErrorState, PageHeader, PageSkeleton, useBreakpoint, useRefetchOnChange } from '../flutics-ui';
import { IssueCard, StatusDot } from '../components/IssueBits';
import { dropPosition, useBoardDrag, type DropTarget } from '../components/useBoardDrag';
import { BOARD_COLUMNS, STATUS } from '../utils/labels';
import { useApp } from '../state/app';

const byPosition = (a: IssueRow, b: IssueRow) => a.position - b.position;

function Column({ status, issues, drag, onPointerDown }: { status: IssueStatus; issues: IssueRow[]; drag: ReturnType<typeof useBoardDrag>['drag']; onPointerDown: ReturnType<typeof useBoardDrag>['start'] }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const { edit } = useApp();
  const rows = issues.filter((i) => i.status === status).sort(byPosition);
  const allowed = !drag || drag.issue.status === status || STATUS_TRANSITIONS[drag.issue.status].includes(status);
  const over = allowed && drag?.target?.status === status ? drag.target : null;
  const line = <div aria-hidden style={{ height: 3, borderRadius: 2, background: token.colorPrimary }} />;
  return (
    <section
      aria-label={STATUS[status].label}
      data-status={status}
      style={{ flex: mobile ? '0 0 82%' : '1 0 208px', minWidth: 0, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', background: token.colorFillQuaternary, borderRadius: 14, opacity: allowed ? 1 : 0.45, outline: over ? `2px dashed ${token.colorPrimary}` : undefined, outlineOffset: -2 }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px' }}>
        <StatusDot status={status} />
        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{STATUS[status].label}</span>
        <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{rows.length}</span>
        <Button type="text" size="small" icon={<PlusOutlined />} aria-label={`Nova issue em ${STATUS[status].label}`} onClick={() => edit({ kind: 'issue', status })} style={{ marginLeft: 'auto' }} />
      </div>
      <div style={{ display: 'grid', gap: 8, padding: '0 8px 10px', alignContent: 'start', flex: 1, minHeight: 120 }}>
        {rows.map((i) => (
          <div key={i.id} data-issue={i.id} onPointerDown={(e) => onPointerDown(e, i)} style={{ display: 'grid', gap: 8, userSelect: 'none', opacity: drag?.issue.id === i.id ? 0.4 : 1 }}>
            {over?.before === i.id && line}
            <IssueCard issue={i} draggable />
          </div>
        ))}
        {over && over.before === null && line}
        {!rows.length && <div style={{ padding: 12, borderRadius: 10, border: `1px dashed ${token.colorBorder}`, textAlign: 'center', fontSize: 12.5, color: token.colorTextSecondary }}>Nenhuma issue</div>}
      </div>
    </section>
  );
}

export function BoardPage() {
  const { token } = theme.useToken();
  const { board, edit, run } = useApp();
  const issues = useQuery<IssueRow>('list_issues', { board_id: board!.id });
  useRefetchOnChange(issues);
  // A dropped card shows in its new place at once; fresh rows replace the guess.
  const [moved, setMoved] = useState<Pick<IssueRow, 'id' | 'status' | 'position'> | null>(null);
  useEffect(() => setMoved(null), [issues.data]);
  const active = issues.rows
    .map((i) => (i.id === moved?.id ? { ...i, ...moved } : i))
    .filter((i) => i.status !== 'canceled' && i.status !== 'duplicate');

  const onDrop = async (issue: IssueRow, { status, before }: DropTarget) => {
    const changes = status !== issue.status;
    if (changes && !STATUS_TRANSITIONS[issue.status].includes(status)) {
      return toast(`Não dá para mover de ${STATUS[issue.status].label} direto para ${STATUS[status].label}.`);
    }
    const column = active.filter((i) => i.status === status).sort(byPosition);
    const others = column.filter((i) => i.id !== issue.id);
    // Dropped back where it already was.
    if (!changes && (column[column.findIndex((i) => i.id === issue.id) + 1]?.id ?? null) === before) return;
    const position = dropPosition(others, before) ?? issue.position;
    setMoved({ id: issue.id, status, position });
    const saved = changes
      ? await run('move_issue', { id: issue.id, status, position }, `Movida para ${STATUS[status].label}.`)
      : await run('reposition_issue', { id: issue.id, position });
    if (!saved) setMoved(null);
  };
  const { drag, start, scroller } = useBoardDrag((issue, target) => void onDrop(issue, target));

  return (
    <>
      <PageHeader
        title="Quadro"
        subtitle={`${board!.name} · ${active.filter((i) => i.status !== 'done').length} issues abertas`}
      />
      {issues.error ? (
        <ErrorState description="Verifique sua conexão e tente novamente." onRetry={() => void issues.refetch()} />
      ) : issues.loading && !issues.data ? (
        <PageSkeleton />
      ) : active.length ? (
        <div ref={scroller} style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 8, scrollSnapType: drag ? 'none' : 'x proximity' }}>
          {BOARD_COLUMNS.map((s) => (
            <Column key={s} status={s} issues={active} drag={drag} onPointerDown={start} />
          ))}
        </div>
      ) : (
        <EmptyState title="Nenhuma issue" description="Crie a primeira issue para começar o quadro." action={{ label: 'Nova issue', onClick: () => edit({ kind: 'issue' }) }} />
      )}
      {drag && (
        <div aria-hidden style={{ position: 'fixed', left: drag.x + 8, top: drag.y + 8, zIndex: 1000, pointerEvents: 'none', maxWidth: 220, padding: '8px 12px', borderRadius: 10, background: token.colorBgElevated, boxShadow: token.boxShadowSecondary, fontSize: 13, fontWeight: 550 }}>
          {drag.issue.issue_key} · {drag.issue.title}
        </div>
      )}
    </>
  );
}
