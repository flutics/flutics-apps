import { Button } from 'antd';
import { PlusOutlined, ProfileOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): cargos em disputa. */
export function CargosPage() {
  return (
    <>
      <PageHeader title="Cargos" subtitle="Cargos em disputa, com número de dígitos e voto em legenda." extra={<Button type="primary" icon={<PlusOutlined />}>Novo cargo</Button>} />
      <Panel padded={false}>
        <EmptyState icon={<ProfileOutlined />} title="Nenhum cargo" description="Cadastre os cargos da eleição para liberar candidaturas." />
      </Panel>
    </>
  );
}
