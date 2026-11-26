import { CheckSquareOutlined, ClockCircleOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel, StatGrid, StatTile } from '../flutics-ui';

/** Skeleton (stage 1): teacher home — grading queue and upcoming due dates. */
export function OverviewPage() {
  return (
    <>
      <PageHeader title="Painel" subtitle="Correções pendentes e entregas próximas das suas turmas." />
      <StatGrid>
        <StatTile label="Para corrigir" value="—" />
        <StatTile label="Entregas hoje" value="—" />
        <StatTile label="Turmas ativas" value="—" />
        <StatTile label="Alunos" value="—" />
      </StatGrid>
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel title="Para corrigir">
          <EmptyState icon={<CheckSquareOutlined />} title="Fila de correção" description="As entregas aguardando nota aparecem aqui." />
        </Panel>
        <Panel title="Entregas próximas">
          <EmptyState icon={<ClockCircleOutlined />} title="Próximos prazos" description="As avaliações com entrega marcada aparecem aqui." />
        </Panel>
      </div>
    </>
  );
}
