import { Button, Card, Space, Tabs, Typography, theme } from 'antd';
import { InventoryTable } from '../components/InventoryTable';
import { PageSkeleton } from '../components/PageSkeleton';
import { StarFilled, StarOutlined } from '@ant-design/icons';
import { Link, toast, useAction, useQuery } from '@flutics/sdk';
import { MOVEMENT_KIND, ITEM_KIND, formatQty } from '../utils/labels';
import { formatMinor, tabularNums } from '../utils/money';

export function ItemPage({ itemId }: { itemId: string }) {
  const { token } = theme.useToken();
  const detail = useQuery<Record<string, unknown>>('item_detail', { item_id: itemId });
  const balances = useQuery<Record<string, unknown>>('item_balances', { item_id: itemId });
  const movements = useQuery<Record<string, unknown>>('item_movements', { item_id: itemId });
  const reservations = useQuery<Record<string, unknown>>('item_reservations', { item_id: itemId });
  const suppliers = useQuery<Record<string, unknown>>('item_suppliers', { item_id: itemId });
  const reverse = useAction('reverse_movement');
  const flushAlertEmails = useAction('flush_stock_alert_emails');
  const prefer = useAction('set_preferred_supplier');
  const row = detail.rows[0];

  if (!row && detail.loading) return <PageSkeleton rows={4} />;
  if (!row) return <Typography.Text type="danger">Item não encontrado</Typography.Text>;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Card>
        <Typography.Title level={4} style={{ marginTop: 0 }}>
          {String(row.name)}
        </Typography.Title>
        <Typography.Text type="secondary">
          {String(row.sku)} · {ITEM_KIND[String(row.kind)] ?? row.kind} · mín. {formatQty(Number(row.min_qty), String(row.uom))}
        </Typography.Text>
      </Card>
      <Tabs
        items={[
          {
            key: 'balances',
            label: 'Saldos',
            children: (
              <InventoryTable
                rowKey="id"
                dataSource={balances.rows}
                pagination={false}
                columns={[
                  { title: 'Local', dataIndex: 'location_name' },
                  { title: 'Lote', dataIndex: 'lot_key' },
                  { title: 'Em estoque', dataIndex: 'on_hand', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
                  { title: 'Reservado', dataIndex: 'reserved', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
                  { title: 'Disponível', dataIndex: 'available', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
                ]}
              />
            ),
          },
          {
            key: 'movements',
            label: 'Movimentações',
            children: (
              <InventoryTable
                rowKey="id"
                dataSource={movements.rows}
                columns={[
                  { title: 'Nº', dataIndex: 'number' },
                  { title: 'Tipo', dataIndex: 'kind', render: (k: string) => MOVEMENT_KIND[k] ?? k },
                  { title: 'Qtd', dataIndex: 'qty', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
                  { title: 'De', dataIndex: 'from_location' },
                  { title: 'Para', dataIndex: 'to_location' },
                  {
                    title: '',
                    render: (_, r: Record<string, unknown>) =>
                      !r.reverses_id ? (
                        <Button
                          size="small"
                          onClick={async () => {
                            await reverse.run({ movement_id: r.id });
                            while (true) {
                              try {
                                await flushAlertEmails.run({});
                              } catch {
                                break;
                              }
                            }
                            toast('Movimento estornado');
                          }}
                        >
                          Estornar
                        </Button>
                      ) : null,
                  },
                ]}
              />
            ),
          },
          {
            key: 'reservations',
            label: 'Reservas',
            children: (
              <InventoryTable
                rowKey="id"
                dataSource={reservations.rows}
                columns={[
                  { title: 'Pedido', dataIndex: 'order_number' },
                  { title: 'Qtd', dataIndex: 'qty', align: 'right', render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span> },
                  { title: 'Status', dataIndex: 'status' },
                ]}
              />
            ),
          },
          {
            key: 'suppliers',
            label: 'Fornecedores',
            children: (
              <InventoryTable
                rowKey="id"
                dataSource={suppliers.rows}
                columns={[
                  { title: 'Fornecedor', dataIndex: 'supplier', render: (n: string, r) => <Link to={`/fornecedores/${r.supplier_id}`}>{n}</Link> },
                  { title: 'Preço', dataIndex: 'price_minor', align: 'right', render: (v, r) => <span style={tabularNums}>{formatMinor(Number(v), String(r.currency ?? 'BRL'))}</span> },
                  {
                    title: 'Preferido',
                    dataIndex: 'preferred',
                    render: (p: boolean, r: Record<string, unknown>) => (
                      <Button
                        type="text"
                        icon={p ? <StarFilled style={{ color: token.colorWarning }} /> : <StarOutlined />}
                        onClick={async () => {
                          await prefer.run({ item_id: itemId, supplier_item_id: r.id });
                          toast('Fornecedor preferido atualizado');
                        }}
                      >
                        {p ? '' : 'Tornar preferido'}
                      </Button>
                    ),
                  },
                ]}
              />
            ),
          },
        ]}
      />
    </Space>
  );
}