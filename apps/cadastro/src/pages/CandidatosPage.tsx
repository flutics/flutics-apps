import { Button } from 'antd';
import { PlusOutlined, IdcardOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): candidaturas por cargo. */
export function CandidatosPage() {
  return (
    <>
      <PageHeader title="Candidatos" subtitle="Candidaturas por cargo, com número, partido e vice." extra={<Button type="primary" icon={<PlusOutlined />}>Novo candidato</Button>} />
      <Panel padded={false}>
        <EmptyState icon={<IdcardOutlined />} title="Nenhum candidato" description="As candidaturas aparecem aqui, agrupadas por cargo." />
      </Panel>
    </>
  );
}
