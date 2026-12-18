import { useMemo } from 'react';
import { useQuery } from '@flutics/sdk';
import { queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { PaymentsTable, type PayRow } from '../components/PaymentsTable';
import { PageHeader, Panel } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';

export function PaymentsPage() {
  const list = useQuery<PayRow>('payments_list', { limit: 200 });
  useRefetchOnChange(list);

  const currency = list.rows[0]?.currency ?? 'BRL';
  const totalMinor = useMemo(() => list.rows.reduce((s, r) => s + Number(r.amount_minor), 0), [list.rows]);

  const fallback = queryFallback(list, 'Pagamentos');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title="Pagamentos" subtitle="Recebimentos registrados nas faturas." />
      <MetricStrip
        items={[
          { label: 'Pagamentos na lista', value: String(list.rows.length) },
          { label: 'Valor recebido', value: formatMinor(totalMinor, currency), emphasize: 'success' },
        ]}
      />
      <Panel padded={false} style={{ overflow: 'hidden', marginTop: 16 }}>
        <PaymentsTable rows={list.rows} loading={list.loading} showInvoice />
      </Panel>
    </>
  );
}
