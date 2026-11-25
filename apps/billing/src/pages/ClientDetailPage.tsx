import { Descriptions } from 'antd';
import { useQuery } from '@flutics/sdk';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';

export function ClientDetailPage({ clientId }: { clientId: string }) {
  const detail = useQuery<{
    legal_name: string;
    trade_name: string | null;
    tax_id: string | null;
    email: string | null;
    phone: string | null;
    payment_terms: string | null;
    notes: string | null;
  }>('client_detail', { client_id: clientId });
  const c = detail.rows[0];
  if (detail.loading && !c) return <PageSkeleton rows={4} />;
  return (
    <>
      <PageHeader title={c?.trade_name ?? c?.legal_name ?? 'Cliente'} />
      {c && (
        <Descriptions bordered column={1} size="small">
          <Descriptions.Item label="Razão social">{c.legal_name}</Descriptions.Item>
          <Descriptions.Item label="Nome fantasia">{c.trade_name ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Documento">{c.tax_id ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="E-mail">{c.email ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Telefone">{c.phone ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Pagamento">{c.payment_terms ?? '—'}</Descriptions.Item>
          <Descriptions.Item label="Observações">{c.notes ?? '—'}</Descriptions.Item>
        </Descriptions>
      )}
    </>
  );
}