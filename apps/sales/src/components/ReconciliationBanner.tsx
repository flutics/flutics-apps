import { Alert, Button, Space, theme, Typography } from 'antd';
import { toast, useAction } from '@flutics/sdk';
import { query } from '@flutics/sdk';

type OrderNeedingReservation = {
  id: string;
  number: string;
  account_name: string;
  revision?: number;
};

type AvailabilityRow = {
  order_line_id: string;
  item_id: string;
  qty_required: number;
  short_qty: number;
};

export function ReconciliationBanner({
  orders,
  onReserved,
}: {
  orders: OrderNeedingReservation[];
  onReserved: () => void;
}) {
  const { token } = theme.useToken();
  const reserve = useAction('inventory__reserve_for_order_v1');
  const setResult = useAction('set_reservation_result');

  if (orders.length === 0) return null;

  const reserveOne = async (order: OrderNeedingReservation) => {
    const avail = await query<AvailabilityRow>('order_availability', { order_id: order.id });
    const lines = avail.rows.filter((r) => r.item_id && Number(r.qty_required) > 0);
    if (lines.length === 0) {
      toast('Nenhum requisito de material para reservar', 'error');
      return;
    }
    const payload = lines.map((r) => ({
      sales_order_line_id: r.order_line_id,
      item_id: r.item_id,
      qty: Number(r.qty_required),
    }));
    const revision = Number(order.revision ?? 1);
    const source_key = `sales:reserve:${order.id}:${revision}`;
    await reserve.run({
      sales_order_id: order.id,
      revision,
      source_key,
      payload,
    });
    const shortTotal = lines.reduce((s, r) => s + Number(r.short_qty ?? 0), 0);
    const reservation_state = shortTotal > 0 ? 'partial' : 'full';
    await setResult.run({ order_id: order.id, reservation_state });
    toast(reservation_state === 'full' ? 'Reserva completa' : 'Reserva parcial registrada');
    onReserved();
  };

  return (
    <Alert
      type="warning"
      showIcon
      message={`${orders.length} pedido(s) aguardando reserva no estoque`}
      description={
        <Space direction="vertical" style={{ width: '100%' }} size="small">
          {orders.slice(0, 5).map((o) => (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', gap: token.marginSM, flexWrap: 'wrap' }}>
              <Typography.Text>
                <strong>{o.number}</strong> · {o.account_name}
              </Typography.Text>
              <Button size="small" type="primary" loading={reserve.loading || setResult.loading} onClick={() => reserveOne(o)}>
                Reservar agora
              </Button>
            </div>
          ))}
          {orders.length > 5 && (
            <Typography.Text type="secondary">e mais {orders.length - 5} pedido(s)…</Typography.Text>
          )}
        </Space>
      }
      style={{ marginBottom: token.marginMD }}
    />
  );
}