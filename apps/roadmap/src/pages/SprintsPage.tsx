import { RocketOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): sprints with the active sprint and its burndown. */
export function SprintsPage() {
  return (
    <>
      <PageHeader title="Sprints" subtitle="Sprint ativo, burndown e próximos ciclos." />
      <Panel padded={false}>
        <EmptyState icon={<RocketOutlined />} title="Nenhum sprint" description="Crie um sprint para planejar o próximo ciclo." />
      </Panel>
    </>
  );
}
