import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): one issue — description, comments, activity and sub-issues. */
export function IssuePage({ issueKey }: { issueKey: string }) {
  void issueKey;
  return (
    <>
      <PageHeader title="Issue" subtitle="Descrição, comentários e atividade." back={{ to: '/lista', label: 'Lista' }} />
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 280px', gap: 16, alignItems: 'start' }}>
        <Panel title="Descrição">
          <EmptyState title="Issue" description="O conteúdo da issue aparece aqui." />
        </Panel>
        <Panel title="Detalhes">
          <EmptyState title="Propriedades" description="Status, prioridade, responsável e sprint." />
        </Panel>
      </div>
    </>
  );
}
