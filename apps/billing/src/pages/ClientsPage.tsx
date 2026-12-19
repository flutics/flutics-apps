import { useMemo, useState } from 'react';
import { Button, Input, Table, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { queryFallback, useDebounced, useRefetchOnChange } from '../flutics-ui';
import { ClientForm } from '../components/forms';
import { MetricStrip } from '../components/MetricStrip';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';

type ClientRow = { id: string; legal_name: string; trade_name: string | null; tax_id: string | null; status: string; sales_account_id: string | null };

export function ClientsPage() {
  const { token } = theme.useToken();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<ClientRow>('clients_list', { q: term || undefined, limit: 200 });
  useRefetchOnChange(list);

  const activeCount = useMemo(() => list.rows.filter((r) => r.status === 'active').length, [list.rows]);
  const fromSales = useMemo(() => list.rows.filter((r) => r.sales_account_id).length, [list.rows]);

  const filtered = Boolean(term);
  const clearFilters = () => setQ('');

  const fallback = queryFallback(list, 'Clientes');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle="Cadastro para faturamento e recebíveis."
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            Novo cliente
          </Button>
        }
      />
      <MetricStrip
        items={[
          { label: 'Clientes na lista', value: String(list.rows.length) },
          { label: 'Ativos', value: String(activeCount), emphasize: 'success' },
          { label: 'Vinculados a Vendas', value: String(fromSales) },
        ]}
      />
      <Input allowClear placeholder="Buscar cliente" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 200px', minWidth: 0, maxWidth: 360, margin: '16px 0' }} />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading ? (
          filtered ? (
            <EmptyState title="Nenhum cliente encontrado" description="Ajuste a busca ou os filtros." action={{ label: 'Limpar filtros', onClick: clearFilters }} />
          ) : (
            <EmptyState
              title="Nenhum cliente"
              description="Cadastre um cliente ou importe uma empresa de Vendas."
              action={{ label: 'Novo cliente', onClick: () => setCreating(true) }}
              secondary={{ label: 'Importar de Vendas', onClick: () => navigateApp('/importar') }}
            />
          )
        ) : (
          <Table<ClientRow>
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            pagination={list.rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 560 }}
            columns={[
              {
                title: 'Cliente',
                key: 'name',
                render: (_, r) => (
                  <>
                    <Link to={`/clientes/${r.id}`} style={{ fontWeight: 600, color: token.colorText }}>
                      {r.trade_name ?? r.legal_name}
                    </Link>
                    {r.trade_name && <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{r.legal_name}</div>}
                  </>
                ),
              },
              { title: 'Documento', dataIndex: 'tax_id', render: (v: string | null) => v ?? '—' },
              { title: 'Origem', dataIndex: 'sales_account_id', render: (v: string | null) => (v ? 'Vendas' : 'Faturamento') },
              { title: 'Situação', dataIndex: 'status', render: (s: string) => <Pill tone={s === 'active' ? 'success' : 'neutral'}>{s === 'active' ? 'Ativo' : 'Inativo'}</Pill> },
            ]}
          />
        )}
      </Panel>
      <ClientForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
