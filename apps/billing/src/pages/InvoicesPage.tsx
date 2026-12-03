import { useState } from 'react';
import { Button, Input, Select, Space } from 'antd';
import { PlusOutlined, ShoppingOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import { queryFallback, useDebounced, useRefetchOnChange } from '../flutics-ui';
import { InvoiceForm } from '../components/forms';
import { InvoiceTable, type InvoiceRow } from '../components/InvoiceTable';
import { EmptyState, PageHeader, Panel } from '../components/ui';
import { invoiceStatusOptions } from '../utils/labels';

export function InvoicesPage() {
  const [status, setStatus] = useState<string>();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<InvoiceRow>('invoices_list', { status, q: term || undefined, limit: 200 });
  useRefetchOnChange(list);

  const fallback = queryFallback(list, 'Faturas');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Faturas"
        extra={
          <>
            <Button icon={<ShoppingOutlined />} onClick={() => navigateApp('/importar')}>
              Gerar do pedido
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Nova fatura
            </Button>
          </>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input allowClear placeholder="Buscar número, cliente ou pedido" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 300 }} />
        <Select allowClear placeholder="Status: todos" aria-label="Status" style={{ width: 180 }} value={status} onChange={setStatus} options={invoiceStatusOptions} />
      </Space>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading && !term && !status ? (
          <EmptyState title="Nenhuma fatura" description="Emita uma fatura avulsa ou a partir de um pedido de Vendas." action={{ label: 'Nova fatura', onClick: () => setCreating(true) }} />
        ) : (
          <InvoiceTable rows={list.rows} loading={list.loading} />
        )}
      </Panel>
      <InvoiceForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
