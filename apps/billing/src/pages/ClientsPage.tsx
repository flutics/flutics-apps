import { useState } from 'react';
import { Input, Table } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';

type ClientRow = {
  id: string;
  legal_name: string;
  trade_name: string | null;
  tax_id: string | null;
  status: string;
  payment_terms: string | null;
};

export function ClientsPage() {
  const [q, setQ] = useState('');
  const list = useQuery<ClientRow>('clients_list', { q: q || undefined });

  if (list.loading && !list.rows.length) return <PageSkeleton rows={6} />;

  return (
    <>
      <PageHeader title="Clientes" />
      <Input.Search allowClear placeholder="Buscar cliente" onSearch={setQ} style={{ width: 280, marginBottom: 16 }} />
      <Table<ClientRow>
        sticky
        dataSource={list.rows}
        rowKey="id"
        locale={{ emptyText: <EmptyState title="Nenhum cliente" description="Importe contas do Vendas ou cadastre manualmente." /> }}
        columns={[
          {
            title: 'Nome',
            render: (_, r) => <Link to={`/clientes/${r.id}`}>{r.trade_name ?? r.legal_name}</Link>,
          },
          { title: 'Razão social', dataIndex: 'legal_name' },
          { title: 'Documento', dataIndex: 'tax_id', render: (v: string | null) => v ?? '—' },
          { title: 'Condição', dataIndex: 'payment_terms', render: (v: string | null) => v ?? '—' },
          { title: 'Status', dataIndex: 'status', render: (s: string) => (s === 'active' ? 'Ativo' : 'Inativo') },
        ]}
      />
    </>
  );
}