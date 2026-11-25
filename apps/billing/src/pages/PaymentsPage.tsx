import { Table } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { formatDatePt, paymentMethodLabel } from '../utils/labels';

type PayRow = {
  id: string;
  invoice_id: string;
  invoice_number: string;
  client_name: string;
  amount_minor: number;
  currency: string;
  method: string;
  paid_at: string;
};

export function PaymentsPage() {
  const settings = useQuery<{ locale: string }>('get_settings');
  const list = useQuery<PayRow>('payments_list', { limit: 100 });
  const locale = settings.rows[0]?.locale ?? 'pt-BR';

  if (list.loading && !list.rows.length) return <PageSkeleton rows={6} />;

  return (
    <>
      <PageHeader title="Pagamentos" />
      <Table<PayRow>
        sticky
        dataSource={list.rows}
        rowKey="id"
        locale={{ emptyText: <EmptyState title="Nenhum pagamento" description="Registre pagamentos na fatura ou via ação record_payment." /> }}
        columns={[
          {
            title: 'Fatura',
            dataIndex: 'invoice_number',
            render: (n: string, r) => <Link to={`/faturas/${r.invoice_id}`}>{n}</Link>,
          },
          { title: 'Cliente', dataIndex: 'client_name' },
          { title: 'Método', dataIndex: 'method', render: paymentMethodLabel },
          { title: 'Data', dataIndex: 'paid_at', render: (d: string) => formatDatePt(d, locale) },
          {
            title: 'Valor',
            dataIndex: 'amount_minor',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
            render: (v: number, r) => formatMinor(v, r.currency, locale),
          },
        ]}
      />
    </>
  );
}