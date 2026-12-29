import { AutomationsPanel, PageHeader } from '../flutics-ui';

export function AutomacoesPage() {
  return (
    <>
      <PageHeader title="Automações" subtitle="Inscrições, entregas recentes e eventos que este app publica." />
      <AutomationsPanel />
    </>
  );
}