import { Button, Card, Descriptions, Space, Table, Tag, Timeline, Typography, theme } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { StageChip } from '../components/StageChip';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { ORDER_STATUS_LABEL, RESERVATION_LABEL, formatDatePt, formatQty } from '../utils/labels';

type OrderHeader = Record<string, unknown>;
type OrderLine = {
  id: string;
  line_no: number;
  product_code: string | null;
  product_name: string | null;
  qty: number;
  uom: string;
  line_total_minor: number;
  delivered_qty: number;
};
type EventRow = { kind: string; at: string; by_name: string | null; data?: unknown };
type AvailRow = {
  item_name: string;
  sku: string;
  qty_required: number;
  available: number;
  reserved: number;
  short_qty: number;
};
type LineStatus = { line_id: string; stage: string };

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const { token } = theme.useToken();
  const header = useQuery<OrderHeader>('order_detail', { order_id: orderId });
  const lines = useQuery<OrderLine>('order_lines', { order_id: orderId });
  const events = useQuery<EventRow>('order_events_list', { order_id: orderId });
  const availability = useQuery<AvailRow>('order_availability', { order_id: orderId });
  const lineStatus = useQuery<LineStatus>('line_status', { order_id: orderId });

  const stageMap = new Map(lineStatus.rows.map((r) => [r.line_id, r.stage]));
  const row = header.rows[0];

  if (!row && header.loading) return <Typography.Text>Carregando…</Typography.Text>;
  if (!row) return <Typography.Text type="danger">Pedido não encontrado</Typography.Text>;

  const currency = String(row.currency ?? 'BRL');

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp('/')}>
          Voltar
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {String(row.number)}
        </Typography.Title>
        <Tag>{ORDER_STATUS_LABEL[String(row.status)] ?? String(row.status)}</Tag>
        <Tag color="blue">{RESERVATION_LABEL[String(row.reservation_state)] ?? String(row.reservation_state)}</Tag>
      </Space>

      <Card>
        <Descriptions column={{ xs: 1, sm: 2, md: 3 }} size="small">
          <Descriptions.Item label="Cliente">{String(row.trade_name ?? row.account_name)}</Descriptions.Item>
          <Descriptions.Item label="Contato">{String(row.contact_name ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Promessa">
            <span style={tabularNums}>{formatDatePt(row.promised_date as string)}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Total">
            <span style={tabularNums}>{formatMinor(Number(row.total_minor), currency)}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Confirmado em">
            <span style={tabularNums}>{formatDatePt(row.confirmed_at as string)}</span>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="Itens do pedido">
        <Table<OrderLine>
          rowKey="id"
          dataSource={lines.rows}
          pagination={false}
          columns={[
            { title: '#', dataIndex: 'line_no', width: 48 },
            {
              title: 'Produto',
              render: (_, l) => (
                <Link to={`/pedidos/${orderId}/itens/${l.id}`}>
                  <Typography.Text strong>{l.product_name ?? l.product_code ?? '—'}</Typography.Text>
                  {l.product_code && (
                    <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                      {l.product_code}
                    </Typography.Text>
                  )}
                </Link>
              ),
            },
            {
              title: 'Qtd',
              dataIndex: 'qty',
              align: 'right',
              render: (v, l) => <span style={tabularNums}>{formatQty(Number(v), l.uom)}</span>,
            },
            {
              title: 'Entregue',
              dataIndex: 'delivered_qty',
              align: 'right',
              render: (v, l) => <span style={tabularNums}>{formatQty(Number(v), l.uom)}</span>,
            },
            {
              title: 'Etapa',
              render: (_, l) => <StageChip stage={stageMap.get(l.id)} />,
            },
            {
              title: 'Total',
              dataIndex: 'line_total_minor',
              align: 'right',
              render: (v) => <span style={tabularNums}>{formatMinor(Number(v), currency)}</span>,
            },
          ]}
        />
      </Card>

      <Card title="Disponibilidade e reserva">
        <Table<AvailRow>
          rowKey={(r) => `${r.sku}-${r.item_name}`}
          dataSource={availability.rows}
          pagination={false}
          locale={{ emptyText: 'Sem requisitos de material' }}
          columns={[
            { title: 'Item', dataIndex: 'item_name' },
            { title: 'SKU', dataIndex: 'sku' },
            {
              title: 'Necessário',
              dataIndex: 'qty_required',
              align: 'right',
              render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span>,
            },
            {
              title: 'Disponível',
              dataIndex: 'available',
              align: 'right',
              render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span>,
            },
            {
              title: 'Reservado',
              dataIndex: 'reserved',
              align: 'right',
              render: (v) => <span style={tabularNums}>{formatQty(Number(v))}</span>,
            },
            {
              title: 'Falta',
              dataIndex: 'short_qty',
              align: 'right',
              render: (v) => (
                <span style={{ ...tabularNums, color: Number(v) > 0 ? token.colorError : undefined }}>
                  {formatQty(Number(v))}
                </span>
              ),
            },
          ]}
        />
      </Card>

      <Card title="Eventos">
        <Timeline
          items={events.rows.map((e) => ({
            children: (
              <span>
                <strong>{e.kind}</strong>
                {e.by_name && ` · ${e.by_name}`}
                <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
                  {formatDatePt(e.at)}
                </Typography.Text>
              </span>
            ),
          }))}
        />
      </Card>
    </Space>
  );
}