import { useState } from 'react';
import { Select, Table, theme } from 'antd';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import type { IssueArea, IssuePriority, IssueRow, IssueStatus } from '../data/model';
import { Avatar, EmptyState, PageHeader, Panel, Pill, RowCard, queryFallback, useBreakpoint } from '../flutics-ui';
import { PriorityIcon, StatusDot } from '../components/IssueBits';
import { AREA, PLAN, PRIORITY, STATUS } from '../utils/labels';
import { demo } from '../utils/demo';

const opts = <T extends string>(rec: Record<T, { label: string } | string>) =>
  (Object.keys(rec) as T[]).map((v) => ({ value: v, label: typeof rec[v] === 'string' ? (rec[v] as string) : (rec[v] as { label: string }).label }));

export function ListPage() {
  const { token } = theme.useToken();
  const issues = useQuery<IssueRow>('list_issues', {});
  const [status, setStatus] = useState<IssueStatus>();
  const [priority, setPriority] = useState<IssuePriority>();
  const [area, setArea] = useState<IssueArea>();
  const mobile = useBreakpoint(767);

  const fallback = queryFallback(issues, 'Lista');
  if (fallback) return <>{fallback}</>;

  const rows = issues.rows
    .filter((i) => (!status || i.status === status) && (!priority || i.priority === priority) && (!area || i.area === area))
    .sort((a, b) => PRIORITY[a.priority].rank - PRIORITY[b.priority].rank || a.key_num - b.key_num);

  return (
    <>
      <PageHeader
        title="Lista"
        subtitle={`${rows.length} de ${issues.rows.length} issues`}
        extra={
          <div style={{ display: 'grid', gridTemplateColumns: `repeat(3, ${mobile ? 'minmax(0, 1fr)' : '150px'})`, gap: 8, width: mobile ? 'calc(100vw - 28px)' : undefined }}>
            <Select allowClear placeholder="Status" aria-label="Filtrar por status" value={status} onChange={setStatus} options={opts(STATUS)} />
            <Select allowClear placeholder="Prioridade" aria-label="Filtrar por prioridade" value={priority} onChange={setPriority} options={opts(PRIORITY)} />
            <Select allowClear placeholder="Área" aria-label="Filtrar por área" value={area} onChange={setArea} options={opts(AREA)} />
          </div>
        }
      />
      <Panel padded={false}>
        {!rows.length ? (
          issues.rows.length ? (
            <EmptyState
              title="Nada neste filtro"
              description="Ajuste os filtros de status, prioridade ou área."
              action={{ label: 'Limpar filtros', onClick: () => { setStatus(undefined); setPriority(undefined); setArea(undefined); } }}
            />
          ) : (
            <EmptyState title="Nenhuma issue" description="Crie a primeira issue para começar a lista." action={{ label: 'Nova issue', onClick: demo('Nova issue') }} />
          )
        ) : mobile ? (
          <div style={{ display: 'grid', gap: 8, padding: 10 }}>
            {rows.map((i) => (
              <RowCard key={i.id} onClick={() => navigateApp(`/issue/${i.issue_key}`)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: token.colorTextSecondary }}>
                  <PriorityIcon priority={i.priority} />
                  <span style={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{i.issue_key}</span>
                  <span>{AREA[i.area]}</span>
                  {i.owner_name && <span style={{ marginLeft: 'auto', display: 'inline-flex' }} title={i.owner_name}><Avatar name={i.owner_name} size={22} tone="neutral" /></span>}
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginTop: 6 }}>
                  <span style={{ display: 'inline-flex', marginTop: 3 }}><StatusDot status={i.status} /></span>
                  <span style={{ fontWeight: 550, lineHeight: 1.35 }}>{i.title}</span>
                </div>
              </RowCard>
            ))}
          </div>
        ) : (
          <Table<IssueRow>
            rowKey="id"
            dataSource={rows}
            pagination={false}
            className="inv-clickrows"
            scroll={{ x: 1040 }}
            onRow={(i) => ({ onClick: () => navigateApp(`/issue/${i.issue_key}`) })}
            columns={[
              { title: '', dataIndex: 'priority', width: 36, align: 'center', render: (p: IssuePriority) => <PriorityIcon priority={p} /> },
              { title: 'Chave', dataIndex: 'issue_key', width: 92, render: (k: string) => <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12.5, color: token.colorTextSecondary, fontWeight: 600 }}>{k}</span> },
              { title: 'Issue', dataIndex: 'title', render: (t: string, i: IssueRow) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <StatusDot status={i.status} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                    <Link to={`/issue/${i.issue_key}`} style={{ fontWeight: 550, color: 'inherit' }}>{t}</Link>
                    {i.labels.map((l) => <Pill key={l} tone="neutral" dot={false}>{l}</Pill>)}
                  </div>
                </div>
              ) },
              { title: 'Área', dataIndex: 'area', width: 120, render: (a: IssueArea) => <Pill tone="neutral" dot={false}>{AREA[a]}</Pill> },
              { title: 'Plano', dataIndex: 'plan', width: 200, render: (p: IssueRow['plan']) => (p ? <span style={{ fontSize: 13, color: token.colorTextSecondary }}>{PLAN[p]}</span> : '—') },
              { title: 'Responsável', dataIndex: 'owner_name', width: 170, render: (n: string | null) => (n ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, whiteSpace: 'nowrap' }}><Avatar name={n} size={22} tone="neutral" />{n}</span> : <span style={{ color: token.colorTextSecondary }}>—</span>) },
              { title: 'Est.', dataIndex: 'estimate', width: 56, align: 'center', render: (e: number | null) => (e != null ? `${e}` : '—') },
            ]}
          />
        )}
      </Panel>
    </>
  );
}
