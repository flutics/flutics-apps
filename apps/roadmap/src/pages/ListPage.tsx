import { useState } from 'react';
import { Select, Table, theme } from 'antd';
import { navigateApp, useQuery } from '@flutics/sdk';
import type { IssueArea, IssuePriority, IssueRow, IssueStatus } from '../data/model';
import { Avatar, EmptyState, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { PriorityIcon, StatusDot } from '../components/IssueBits';
import { AREA, PLAN, PRIORITY, STATUS } from '../utils/labels';

const opts = <T extends string>(rec: Record<T, { label: string } | string>) =>
  (Object.keys(rec) as T[]).map((v) => ({ value: v, label: typeof rec[v] === 'string' ? (rec[v] as string) : (rec[v] as { label: string }).label }));

export function ListPage() {
  const { token } = theme.useToken();
  const issues = useQuery<IssueRow>('list_issues', {});
  const [status, setStatus] = useState<IssueStatus>();
  const [priority, setPriority] = useState<IssuePriority>();
  const [area, setArea] = useState<IssueArea>();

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
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Select allowClear placeholder="Status" style={{ width: 150 }} value={status} onChange={setStatus} options={opts(STATUS)} />
            <Select allowClear placeholder="Prioridade" style={{ width: 150 }} value={priority} onChange={setPriority} options={opts(PRIORITY)} />
            <Select allowClear placeholder="Área" style={{ width: 150 }} value={area} onChange={setArea} options={opts(AREA)} />
          </div>
        }
      />
      <Panel padded={false}>
        {rows.length ? (
          <Table<IssueRow>
            rowKey="id"
            dataSource={rows}
            pagination={false}
            className="inv-clickrows"
            onRow={(i) => ({ onClick: () => navigateApp(`/issue/${i.issue_key}`) })}
            columns={[
              { title: '', dataIndex: 'priority', width: 36, align: 'center', render: (p: IssuePriority) => <PriorityIcon priority={p} /> },
              { title: 'Chave', dataIndex: 'issue_key', width: 92, render: (k: string) => <span style={{ fontVariantNumeric: 'tabular-nums', fontSize: 12.5, color: token.colorTextTertiary, fontWeight: 600 }}>{k}</span> },
              { title: 'Issue', dataIndex: 'title', render: (t: string, i: IssueRow) => (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <StatusDot status={i.status} />
                  <span style={{ fontWeight: 550 }}>{t}</span>
                  {i.labels.map((l) => <Pill key={l} tone="neutral" dot={false}>{l}</Pill>)}
                </div>
              ) },
              { title: 'Área', dataIndex: 'area', width: 120, render: (a: IssueArea) => <Pill tone="neutral" dot={false}>{AREA[a]}</Pill> },
              { title: 'Plano', dataIndex: 'plan', width: 150, render: (p: IssueRow['plan']) => (p ? <span style={{ fontSize: 13, color: token.colorTextSecondary }}>{PLAN[p]}</span> : '—') },
              { title: 'Responsável', dataIndex: 'owner_name', width: 150, render: (n: string | null) => (n ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><Avatar name={n} size={22} tone="neutral" />{n}</span> : <span style={{ color: token.colorTextTertiary }}>—</span>) },
              { title: 'Est.', dataIndex: 'estimate', width: 56, align: 'center', render: (e: number | null) => (e != null ? `${e}` : '—') },
            ]}
          />
        ) : (
          <EmptyState title="Nada neste filtro" description="Ajuste os filtros de status, prioridade ou área." />
        )}
      </Panel>
    </>
  );
}
