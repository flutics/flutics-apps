import { useState } from 'react';
import { Button, Input, Table } from 'antd';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { useDebounced, useRefetchOnChange, useRun } from '../flutics-ui';
import { EmptyState, ErrorState, PageHeader, Panel, Pill, tabular } from '../components/ui';
import { lineTotalMinor, netUnitMinor } from '../domain/aging';
import { formatMinor } from '../utils/formatMoney';

type SalesAcct = { id: string; legal_name: string; trade_name: string | null };
type OrderLine = { sales_order_line_id: string; order_id: string; order_number: string; line_no: number; order_qty: number; billed_qty: number; open_qty: number; unit_price_minor: number; line_total_minor: number };
type Order = { order_id: string; order_number: string; lines: number; open_minor: number };

export function ImportPage() {
  const [orderQ, setOrderQ] = useState('');
  const term = useDebounced(orderQ.trim());
  const accounts = useQuery<SalesAcct>('sales_accounts_import', { limit: 100 });
  const lines = useQuery<OrderLine>('sales_order_lines_import', { order_number: term || undefined, limit: 200 });
  const clients = useQuery<{ sales_account_id: string | null }>('clients_list', { limit: 200 });
  useRefetchOnChange(accounts, lines, clients);
  const { run, busy } = useRun();
  const imported = new Set(clients.rows.map((c) => c.sales_account_id));

  const orders = new Map<string, Order>();
  for (const l of lines.rows) {
    if (Number(l.open_qty) <= 0) continue;
    const o = orders.get(l.order_id) ?? { order_id: l.order_id, order_number: l.order_number, lines: 0, open_minor: 0 };
    o.lines += 1;
    o.open_minor += lineTotalMinor(Number(l.open_qty), netUnitMinor(l));
    orders.set(l.order_id, o);
  }
  const unavailable = (retry: () => unknown) => <ErrorState title="Não foi possível consultar Vendas" description="Confirme que o app Vendas está publicado e compartilhado com o Faturamento." onRetry={() => void retry()} />;

  return (
    <>
      <PageHeader title="Importar de Vendas" />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel
          title="Pedidos a faturar"
          padded={false}
          style={{ overflow: 'hidden' }}
          extra={<Input allowClear placeholder="Número do pedido" value={orderQ} onChange={(e) => setOrderQ(e.target.value)} style={{ width: 200 }} />}
        >
          {lines.error ? (
            unavailable(lines.refetch)
          ) : !orders.size && !lines.loading ? (
            <EmptyState title="Nada a faturar" description="Pedidos de Vendas com saldo aparecem aqui." />
          ) : (
            <Table<Order>
              rowKey="order_id"
              loading={lines.loading}
              dataSource={[...orders.values()]}
              pagination={false}
              scroll={{ x: 480 }}
              columns={[
                { title: 'Pedido', dataIndex: 'order_number', render: (v) => <b>{v}</b> },
                { title: 'Itens com saldo', dataIndex: 'lines', align: 'right' },
                { title: 'Saldo a faturar', dataIndex: 'open_minor', align: 'right', render: (v) => <span style={tabular}>{formatMinor(v)}</span> },
                {
                  title: '',
                  key: 'go',
                  align: 'right',
                  render: (_, o) => (
                    <Button type="primary" size="small" onClick={() => navigateApp(`/pedidos/${o.order_id}/faturar`)}>
                      Faturar
                    </Button>
                  ),
                },
              ]}
            />
          )}
        </Panel>
        <Panel title="Empresas de Vendas" padded={false} style={{ overflow: 'hidden' }} extra={<Link to="/clientes">Ver clientes</Link>}>
          {accounts.error ? (
            unavailable(accounts.refetch)
          ) : !accounts.rows.length && !accounts.loading ? (
            <EmptyState title="Nenhuma empresa em Vendas" />
          ) : (
            <Table<SalesAcct>
              rowKey="id"
              loading={accounts.loading}
              dataSource={accounts.rows}
              pagination={accounts.rows.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
              scroll={{ x: 480 }}
              columns={[
                { title: 'Nome', key: 'name', render: (_, r) => r.trade_name ?? r.legal_name },
                { title: 'Razão social', dataIndex: 'legal_name' },
                {
                  title: '',
                  key: 'import',
                  align: 'right',
                  width: 140,
                  render: (_, r) =>
                    imported.has(r.id) ? (
                      <Pill tone="success">Importada</Pill>
                    ) : (
                      <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => run('import_client_from_sales', { sales_account_id: r.id }, 'Cliente importado', r.id)}>
                        Importar
                      </Button>
                    ),
                },
              ]}
            />
          )}
        </Panel>
      </div>
    </>
  );
}
