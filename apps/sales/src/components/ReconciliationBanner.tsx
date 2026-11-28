import { Alert, Button, Space, Typography, theme } from 'antd';
import { toast } from '@flutics/sdk';
import { Link } from '@flutics/sdk';
import { useRun } from '../flutics-ui';
import { reserveOrder } from '../domain/reservation';

type OrderNeedingReservation = { id: string; number: string; account_name: string; revision?: number };

export function ReconciliationBanner({ orders }: { orders: OrderNeedingReservation[] }) {
  const { token } = theme.useToken();
  const { runTask, busy } = useRun();
  if (orders.length === 0) return null;
  return (
    <Alert
      type="warning"
      showIcon
      message={orders.length === 1 ? '1 pedido aguardando reserva no estoque' : `${orders.length} pedidos aguardando reserva no estoque`}
      description={
        <Space direction="vertical" style={{ width: '100%' }} size="small">
          {orders.slice(0, 5).map((o) => (
            <div key={o.id} style={{ display: 'flex', justifyContent: 'space-between', gap: token.marginSM, flexWrap: 'wrap' }}>
              <Typography.Text>
                <Link to={`/pedidos/${o.id}`}>{o.number}</Link> {o.account_name}
              </Typography.Text>
              <Button
                size="small"
                type="primary"
                loading={busy === o.id}
                disabled={!!busy}
                onClick={() => runTask(o.id, async () => toast(await reserveOrder(o.id, Number(o.revision ?? 1))))}
              >
                Reservar agora
              </Button>
            </div>
          ))}
          {orders.length > 5 && <Typography.Text type="secondary">e mais {orders.length - 5}</Typography.Text>}
        </Space>
      }
    />
  );
}
