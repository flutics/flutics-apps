import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): boards and workspace settings. */
export function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" subtitle="Boards, workflow e preferências do workspace." />
      <Panel title="Boards">
        <EmptyState title="Ajustes em breve" description="As boards e as preferências do workspace aparecem aqui." />
      </Panel>
    </>
  );
}
