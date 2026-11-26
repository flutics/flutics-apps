import { Button } from 'antd';
import { PlusOutlined, FlagOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): partidos. */
export function PartidosPage() {
  return (
    <>
      <PageHeader title="Partidos" subtitle="Siglas e números de legenda." extra={<Button type="primary" icon={<PlusOutlined />}>Novo partido</Button>} />
      <Panel padded={false}>
        <EmptyState icon={<FlagOutlined />} title="Nenhum partido" description="Cadastre os partidos para vincular às candidaturas." />
      </Panel>
    </>
  );
}
