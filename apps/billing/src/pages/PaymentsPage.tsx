import { useMemo } from 'react';
import { Button } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import { toast, useQuery } from '@flutics/sdk';
import { fromMinor, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { PaymentsTable, type PayRow } from '../components/PaymentsTable';
import { PageHeader, Panel } from '../components/ui';
import { exportCsv } from '../utils/exportCsv';
import { formatMinor } from '../utils/formatMoney';
import { formatDatePt, paymentMethodLabel } from '../utils/labels';

export function PaymentsPage() {
  const list = useQuery<PayRow>('payments_list', { limit: 200 });
  useRefetchOnChange(list);

  const currency = list.rows[0]?.currency ?? 'BRL';
  const totalMinor = useMemo(() => list.rows.reduce((s, r) => s + Number(r.amount_minor), 0), [list.rows]);

  const fallback = queryFallback(list, 'Pagamentos');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Pagamentos"
        subtitle="Recebimentos registrados nas faturas."
        extra={
          <Button
            icon={<DownloadOutlined />}
            disabled={!list.rows.length}
            onClick={() => {
              if (list.rows.length >= 200) toast('A lista tem o limite de 200 linhas. Refine a busca para exportar o restante.');
              void exportCsv(
                'pagamentos.csv',
                ['Fatura', 'Cliente', 'Data', 'Método', 'Valor', 'Moeda'],
                list.rows.map((r) => [
                  r.invoice_number,
                  r.client_name,
                  formatDatePt(r.paid_at),
                  paymentMethodLabel(r.method),
                  fromMinor(r.amount_minor, r.currency),
                  r.currency,
                ]),
              );
            }}
          >
            Exportar CSV
          </Button>
        }
      />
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
