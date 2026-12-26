import { Button, Table, theme } from 'antd';
import { CheckSquareOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import type { AssignmentRow } from '../data/model';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { dateLabel } from '../utils/time';
import { demo } from '../utils/demo';

export function GradesPage() {
  const { token } = theme.useToken();
  const grades = useQuery<AssignmentRow>('t_grades', {});
  const fallback = queryFallback(grades, 'Notas');
  if (fallback) return <>{fallback}</>;

  return (
    <>
      <PageHeader title="Notas" subtitle="Notas por avaliação e liberação para os alunos." />
      <Panel padded={grades.rows.length === 0}>
        {grades.rows.length ? (
          <Table
            rowKey="id"
            dataSource={grades.rows}
            pagination={false}
            scroll={{ x: 'max-content' }}
            className="inv-clickrows"
            onRow={(a) => ({ onClick: () => navigateApp(`/avaliacoes/${a.id}`) })}
            columns={[
              { title: 'Avaliação', dataIndex: 'title', render: (t: string, a: AssignmentRow) => (
                <div><div style={{ fontWeight: 600 }}>{t}</div><div style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{a.class_name}</div></div>
              ) },
              { title: 'Entregues', key: 'subm', align: 'center', render: (_: unknown, a: AssignmentRow) => `${a.submitted_count}/${a.submission_count}` },
              { title: 'Corrigidas', key: 'grad', align: 'center', render: (_: unknown, a: AssignmentRow) => (
                <span style={{ color: a.graded_count < a.submitted_count ? token.colorWarningText : undefined }}>{a.graded_count}/{a.submitted_count}</span>
              ) },
              { title: 'Prazo', dataIndex: 'due_at', render: (d: string | null) => (d ? dateLabel(d) : '—') },
              { title: 'Notas', key: 'rel', render: (_: unknown, a: AssignmentRow) => (
                a.grades_released ? <Pill tone="success">Liberadas</Pill> : <Pill tone="neutral">Não liberadas</Pill>
              ) },
              { title: '', key: 'act', align: 'right', render: (_: unknown, a: AssignmentRow) => (
                <Button
                  size="small"
                  onClick={(e) => { e.stopPropagation(); (a.grades_released ? demo('Ocultar notas') : demo('Liberar notas'))(); }}
                >
                  {a.grades_released ? 'Ocultar' : 'Liberar'}
                </Button>
              ) },
            ]}
          />
        ) : (
          <EmptyState icon={<CheckSquareOutlined />} title="Sem notas ainda" description="As notas lançadas nas correções aparecem aqui." />
        )}
      </Panel>
    </>
  );
}
