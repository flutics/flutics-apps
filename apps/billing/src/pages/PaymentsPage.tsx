import { useQuery } from '@flutics/sdk';
import { queryFallback, useRefetchOnChange } from '../flutics-ui';
import { PaymentsTable, type PayRow } from '../components/PaymentsTable';
import { PageHeader, Panel } from '../components/ui';

export function PaymentsPage() {
  const list = useQuery<PayRow>('payments_list', { limit: 200 });
  useRefetchOnChange(list);
  const fallback = queryFallback(list, 'Pagamentos');
  if (fallback) return fallback;
  return (
    <>
      <PageHeader title="Pagamentos" />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        <PaymentsTable rows={list.rows} loading={list.loading} showInvoice />
      </Panel>
    </>
  );
}
