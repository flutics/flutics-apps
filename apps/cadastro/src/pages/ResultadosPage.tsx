import { BarChartOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): apuração por cargo. */
export function ResultadosPage() {
  return (
    <>
      <PageHeader title="Resultados" subtitle="Apuração por cargo: candidatos, legenda, brancos e nulos." />
      <Panel>
        <EmptyState icon={<BarChartOutlined />} title="Sem votos" description="Os resultados aparecem aqui conforme as cédulas são registradas." />
      </Panel>
    </>
  );
}
