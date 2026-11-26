import { EmptyState, PageHeader, Panel } from '../flutics-ui';

/** Skeleton (stage 1): teacher preferences. */
export function SettingsPage() {
  return (
    <>
      <PageHeader title="Ajustes" subtitle="Preferências de correção e notificações." />
      <Panel title="Preferências">
        <EmptyState title="Ajustes em breve" description="As preferências da sua conta de professor aparecem aqui." />
      </Panel>
    </>
  );
}
