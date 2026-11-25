import { useState } from 'react';
import { Button, Input, Space, Table, Typography } from 'antd';
import { Link, useAction, useQuery, toast } from '@flutics/sdk';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { tabularNums } from '../utils/formatMoney';

type SalesAcct = { id: string; legal_name: string; trade_name: string | null; status: string };
type OrderLine = {
  sales_order_line_id: string;
  order_id: string;
  order_number: string;
  line_no: number;
  order_qty: number;
  billed_qty: number;
  open_qty: number;
  unit_price_minor: number;
};

export function ImportPage() {
  const [orderQ, setOrderQ] = useState('PV-26');
  const accounts = useQuery<SalesAcct>('sales_accounts_import', { q: undefined, limit: 20 });
  const lines = useQuery<OrderLine>('sales_order_lines_import', { order_number: orderQ || undefined, limit: 50 });
  const importClient = useAction('import_client_from_sales');

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader title="Importar" />
      <Typography.Title level={5}>Contas do Vendas</Typography.Title>
      <Table<SalesAcct>
        size="small"
        pagination={false}
        dataSource={accounts.rows}
        rowKey="id"
        locale={{ emptyText: <EmptyState title="Vendas não instalado" description="Funciona standalone: cadastre clientes em Clientes." /> }}
        columns={[
          { title: 'Nome', render: (_, r) => r.trade_name ?? r.legal_name },
          { title: 'Razão social', dataIndex: 'legal_name' },
          {
            title: '',
            width: 120,
            render: (_, r) => (
              <Button
                size="small"
                loading={importClient.loading}
                onClick={async () => {
                  await importClient.run({ sales_account_id: r.id });
                  toast('Cliente importado');
                }}
              >
                Importar
              </Button>
            ),
          },
        ]}
      />

      <Typography.Title level={5}>Gerar fatura do pedido</Typography.Title>
      <Input.Search allowClear defaultValue={orderQ} placeholder="Número do pedido" onSearch={setOrderQ} style={{ maxWidth: 280 }} />
      <Table<OrderLine>
        sticky
        size="small"
        dataSource={lines.rows}
        rowKey="sales_order_line_id"
        locale={{ emptyText: <EmptyState title="Sem linhas" description="Informe um pedido ou use dados locais." /> }}
        columns={[
          { title: 'Pedido', dataIndex: 'order_number' },
          { title: 'Linha', dataIndex: 'line_no' },
          {
            title: 'Qtd pedido',
            dataIndex: 'order_qty',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
          },
          {
            title: 'Já faturado',
            dataIndex: 'billed_qty',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
          },
          {
            title: 'Aberto',
            dataIndex: 'open_qty',
            align: 'right',
            onCell: () => ({ style: tabularNums }),
          },
          {
            title: '',
            render: (_, r) => (
              <Link to={`/pedidos/${r.order_id}/faturar`}>Faturar</Link>
            ),
          },
        ]}
      />
    </Space>
  );
}