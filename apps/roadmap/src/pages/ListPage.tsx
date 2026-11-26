import { UnorderedListOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): flat issue list with filters. */
export function ListPage() {
  return (
    <>
      <PageHeader title="Lista" subtitle="Todas as issues, filtráveis por status, prioridade e área." />
      <Panel padded={false}>
        <EmptyState icon={<UnorderedListOutlined />} title="Nenhuma issue" description="As issues das suas boards aparecem aqui." />
      </Panel>
    </>
  );
}
