import { CheckSquareOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): grades across assignments, with release control. */
export function GradesPage() {
  return (
    <>
      <PageHeader title="Notas" subtitle="Notas por avaliação e liberação para os alunos." />
      <Panel padded={false}>
        <EmptyState icon={<CheckSquareOutlined />} title="Sem notas ainda" description="As notas lançadas nas correções aparecem aqui." />
      </Panel>
    </>
  );
}
