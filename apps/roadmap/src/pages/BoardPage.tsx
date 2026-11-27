import { Button, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { BoardRow, IssueRow } from '../data/model';
import { EmptyState, ErrorState, PageHeader, PageSkeleton, useBreakpoint } from '../flutics-ui';
import { IssueCard, StatusDot } from '../components/IssueBits';
import { BOARD_COLUMNS, STATUS } from '../utils/labels';
import { demo } from '../utils/demo';

function Column({ status, issues }: { status: (typeof BOARD_COLUMNS)[number]; issues: IssueRow[] }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const rows = issues.filter((i) => i.status === status).sort((a, b) => a.position - b.position);
  return (
    <section aria-label={STATUS[status].label} style={{ flex: mobile ? '0 0 82%' : '1 0 208px', minWidth: 0, scrollSnapAlign: 'start', display: 'flex', flexDirection: 'column', background: token.colorFillQuaternary, borderRadius: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px' }}>
        <StatusDot status={status} />
        <span style={{ fontWeight: 600, fontSize: 13.5 }}>{STATUS[status].label}</span>
        <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{rows.length}</span>
        <Button type="text" size="small" icon={<PlusOutlined />} aria-label={`Nova issue em ${STATUS[status].label}`} onClick={demo('Nova issue')} style={{ marginLeft: 'auto' }} />
      </div>
      <div style={{ display: 'grid', gap: 8, padding: '0 8px 10px', alignContent: 'start', minHeight: 120 }}>
        {rows.length ? rows.map((i) => <IssueCard key={i.id} issue={i} />) : <div style={{ padding: 12, borderRadius: 10, border: `1px dashed ${token.colorBorder}`, textAlign: 'center', fontSize: 12.5, color: token.colorTextSecondary }}>Nenhuma issue</div>}
      </div>
    </section>
  );
}

export function BoardPage() {
  const boards = useQuery<BoardRow>('list_boards', {});
  const issues = useQuery<IssueRow>('list_issues', {});
  const board = boards.rows[0];
  const onBoard = board ? issues.rows.filter((i) => i.board_id === board.id) : issues.rows;
  const active = onBoard.filter((i) => i.status !== 'canceled' && i.status !== 'duplicate');

  return (
    <>
      <PageHeader
        title="Quadro"
        subtitle={board ? `${board.name} · ${active.filter((i) => i.status !== 'done').length} issues abertas` : 'Issues por status.'}
      />
      {issues.error ? (
        <ErrorState description="Verifique sua conexão e tente novamente." onRetry={() => void issues.refetch()} />
      ) : issues.loading ? (
        <PageSkeleton />
      ) : active.length ? (
        <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 8, scrollSnapType: 'x proximity' }}>
          {BOARD_COLUMNS.map((s) => (
            <Column key={s} status={s} issues={active} />
          ))}
        </div>
      ) : (
        <EmptyState title="Nenhuma issue" description="Crie a primeira issue para começar o quadro." action={{ label: 'Nova issue', onClick: demo('Nova issue') }} />
      )}
    </>
  );
}
