import { Button, Card, Descriptions, Space, Typography, theme } from 'antd';
import dayjs from 'dayjs';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { navigateApp, toast, useAction, useQuery } from '@flutics/sdk';
import { LineTimeline } from '../components/LineTimeline';
import { StageChip } from '../components/StageChip';
import { tabularNums } from '../utils/formatMoney';
import { formatQty } from '../utils/labels';

type LineStatusRow = {
  line_id: string;
  order_id: string;
  order_number: string;
  product_code: string;
  product_name: string;
  qty: number;
  uom: string;
  delivered_qty: number;
  stage: string;
  stage_no: number;
  make_policy?: string;
  reserved_pct: number | null;
  reserved_complete_at: string | null;
  assembly_started_at: string | null;
  finished_at: string | null;
  shipped_at: string | null;
};

export function LineItemPage({ orderId, lineId }: { orderId: string; lineId: string }) {
  const { token } = theme.useToken();
  const deliver = useAction('record_delivery');
  const status = useQuery<LineStatusRow>('line_status', { order_id: orderId, line_id: lineId });
  const row = status.rows[0];

  if (!row && status.loading) return <Typography.Text>Carregando…</Typography.Text>;
  if (!row) return <Typography.Text type="danger">Item não encontrado</Typography.Text>;

  const remaining = Number(row.qty) - Number(row.delivered_qty);
  const recordDelivery = async () => {
    if (remaining <= 0) return;
    await deliver.run({
      order_line_id: lineId,
      qty: remaining,
      delivered_on: dayjs().format('YYYY-MM-DD'),
    });
    toast('Entrega registrada');
    await status.refetch();
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap align="center">
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp(`/pedidos/${orderId}`)}>
          Voltar ao pedido
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {row.product_name}
        </Typography.Title>
        <StageChip stage={row.stage} />
      </Space>

      <Card style={{ background: token.colorBgContainer }}>
        <Descriptions column={{ xs: 1, sm: 2 }} size="small">
          <Descriptions.Item label="Pedido">{row.order_number}</Descriptions.Item>
          <Descriptions.Item label="Código">{row.product_code}</Descriptions.Item>
          <Descriptions.Item label="Quantidade">
            <span style={tabularNums}>{formatQty(Number(row.qty), row.uom)}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Entregue">
            <span style={tabularNums}>{formatQty(Number(row.delivered_qty), row.uom)}</span>
          </Descriptions.Item>
          {row.reserved_pct != null && (
            <Descriptions.Item label="Reserva">
              <span style={tabularNums}>{Math.round(Number(row.reserved_pct))}%</span>
            </Descriptions.Item>
          )}
        </Descriptions>
      </Card>

      {remaining > 0 && (
        <Button type="primary" loading={deliver.loading} onClick={recordDelivery}>
          Registrar entrega ({formatQty(remaining, row.uom)})
        </Button>
      )}

      <LineTimeline row={row} />
    </Space>
  );
}