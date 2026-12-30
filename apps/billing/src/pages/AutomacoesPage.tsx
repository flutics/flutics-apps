import { AutomationsPanel, PageHeader } from '../flutics-ui';
import { t } from '../i18n';

export function AutomacoesPage() {
  return (
    <>
      <PageHeader title={t('Automations')} subtitle={t('Subscriptions, recent deliveries, and events this app publishes.')} />
      <AutomationsPanel />
    </>
  );
}
