import { Button, theme } from 'antd';
import { PlusOutlined, TeamOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import type { ClassRow } from '../data/model';
import { EmptyState, PageHeader, Panel, RowCard, queryFallback } from '../flutics-ui';
import { demo } from '../utils/demo';

function ClassCard({ c }: { c: ClassRow }) {
  const { token } = theme.useToken();
  return (
    <RowCard onClick={() => navigateApp(`/turmas/${c.id}`)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ width: 10, height: 36, borderRadius: 6, background: c.color ?? token.colorPrimary, flexShrink: 0 }} aria-hidden />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
          <div style={{ fontSize: 13, color: token.colorTextSecondary }}>
            {c.student_count} {c.student_count === 1 ? 'aluno' : 'alunos'} · {c.assignment_count} {c.assignment_count === 1 ? 'avaliação' : 'avaliações'}
          </div>
        </div>
        {c.section && <span style={{ fontSize: 12.5, color: token.colorTextTertiary, whiteSpace: 'nowrap' }}>{c.section}</span>}
      </div>
    </RowCard>
  );
}

export function ClassesPage() {
  const classes = useQuery<ClassRow>('t_classes', {});
  const fallback = queryFallback(classes, 'Turmas');

  return (
    <>
      <PageHeader
        title="Turmas"
        subtitle="Suas turmas, com alunos matriculados e avaliações."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={demo('Nova turma')}>
            Nova turma
          </Button>
        }
      />
      {fallback ?? (
        <Panel padded={classes.rows.length === 0}>
          {classes.rows.length ? (
            <div style={{ display: 'grid', gap: 8, padding: 10 }}>
              {classes.rows.map((c) => (
                <ClassCard key={c.id} c={c} />
              ))}
            </div>
          ) : (
            <EmptyState icon={<TeamOutlined />} title="Nenhuma turma" description="Crie uma turma para começar a lançar avaliações." action={{ label: 'Nova turma', onClick: demo('Nova turma') }} />
          )}
        </Panel>
      )}
    </>
  );
}
