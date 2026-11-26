import { Alert, Button, Card, Descriptions, Space, Table, Tag, Timeline, Typography, theme } from 'antd';
import { ArrowLeftOutlined, RightOutlined } from '@ant-design/icons';
import { Link, navigateApp, query, toast, useAction, useQuery } from '@flutics/sdk';
import { releaseSourceKey } from '../domain/lineStage';
import {
  loadReservePayload,
  reservationSourceKey,
  resolveReservationState,
  type AvailabilityRow,
} from '../domain/reservation';
import { EntityAvatar } from '../components/EntityAvatar';
import { ReservationChip } from '../components/ReservationChip';
import { StageChip } from '../components/StageChip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { EmptyState, queryFallback } from '../components/ui';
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
  const mobile = useBreakpoint(767);
  const confirm = useAction('confirm_order');
  const reserve = useAction('inventory__reserve_for_order_v1');
  const release = useAction('inventory__release_order_v1');
  const cancel = useAction('cancel_order');
  const setResult = useAction('set_reservation_result');
  const header = useQuery<OrderHeader>('order_detail', { order_id: orderId });
  const lines = useQuery<OrderLine>('order_lines', { order_id: orderId });
  const events = useQuery<EventRow>('order_events_list', { order_id: orderId });
  const availability = useQuery<AvailRow>('order_availability', { order_id: orderId });
  const lineStatus = useQuery<LineStatus>('line_status', { order_id: orderId });

  const stageMap = new Map(lineStatus.rows.map((r) => [r.line_id, r.stage]));
  const row = header.rows[0];

  const fallback = queryFallback(header, 'Pedido');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Pedido não encontrado" description="Ele pode ter sido removido. Volte para a lista de pedidos." />;

  const currency = String(row.currency ?? 'BRL');
  const status = String(row.status ?? '');

  const confirmAndReserve = async () => {
    await confirm.run({ order_id: orderId });
    const revision = 1;
    const payload = await loadReservePayload(orderId);
    if (payload.length > 0) {
      await reserve.run({
        sales_order_id: orderId,
        revision,
        source_key: reservationSourceKey(orderId, revision),
        payload,
      });
      const avail = await query<AvailabilityRow>('order_availability', { order_id: orderId });
      const { state, requireFullBlocked } = await resolveReservationState(avail.rows);
      await setResult.run({ order_id: orderId, reservation_state: state });
      if (requireFullBlocked) toast('Falta material; política exige reserva completa', 'error');
    }
    toast('Pedido confirmado');
    await Promise.all([header.refetch(), lines.refetch(), availability.refetch(), events.refetch(), lineStatus.refetch()]);
  };

  const reserveNow = async () => {
    const revision = Number(row.revision ?? 1);
    const payload = await loadReservePayload(orderId);
    if (payload.length === 0) {
      toast('Nenhum requisito de material para reservar', 'error');
      return;
    }
    await reserve.run({
      sales_order_id: orderId,
      revision,
      source_key: reservationSourceKey(orderId, revision),
      payload,
    });
    const avail = await query<AvailabilityRow>('order_availability', { order_id: orderId });
    const { state: reservation_state, requireFullBlocked } = await resolveReservationState(avail.rows);
    await setResult.run({ order_id: orderId, reservation_state });
    if (requireFullBlocked) toast('Falta material; política exige reserva completa', 'error');
    else toast(reservation_state === 'full' ? 'Reserva completa' : 'Reserva parcial registrada');
    await Promise.all([header.refetch(), availability.refetch(), events.refetch()]);
  };

  const cancelWithRelease = async () => {
    const revision = Number(row.revision ?? 1);
    if (['pending', 'partial', 'full'].includes(String(row.reservation_state))) {
      await release.run({
        sales_order_id: orderId,
        revision,
        source_key: releaseSourceKey(orderId, revision),
      });
    }
    await cancel.run({ order_id: orderId });
    toast('Pedido cancelado');
    await Promise.all([header.refetch(), events.refetch(), availability.refetch()]);
  };

  const cancellable = !['draft', 'cancelled', 'closed'].includes(status);
  const shortTotal = availability.rows.reduce((s, r) => s + Math.max(0, Number(r.short_qty ?? 0)), 0);

  if (mobile) {
    return (
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp('/')} style={{ paddingLeft: 0 }}>
          Voltar
        </Button>
        <div>
          <Typography.Title level={4} style={{ margin: 0 }}>
            {String(row.number)}
          </Typography.Title>
          <Typography.Text type="secondary" style={{ display: 'block' }}>
            {String(row.trade_name ?? row.account_name)}
          </Typography.Text>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <Typography.Text style={{ ...tabularNums, fontSize: 22, fontWeight: 700 }}>
            {formatMinor(Number(row.total_minor), currency)}
          </Typography.Text>
          <ReservationChip state={String(row.reservation_state)} />
        </div>
        {shortTotal > 0 && (
          <Alert type="warning" showIcon message="Faltam componentes" description="A reserva não cobre todos os itens do pedido." />
        )}
        <Typography.Text strong style={{ marginTop: token.marginXS }}>
          Itens ({lines.rows.length})
        </Typography.Text>
        <Space direction="vertical" size="small" style={{ width: '100%' }}>
          {lines.rows.map((l) => (
            <Card
              key={l.id}
              size="small"
              hoverable
              onClick={() => navigateApp(`/pedidos/${orderId}/itens/${l.id}`)}
              styles={{ body: { padding: 12 } }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <EntityAvatar label={l.product_name ?? l.product_code ?? 'Item'} id={l.id} size={40} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Typography.Text strong ellipsis style={{ display: 'block' }}>
                    {l.product_name ?? l.product_code ?? '—'}
                  </Typography.Text>
                  <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                    {formatQty(Number(l.qty), l.uom)} · <StageChip stage={stageMap.get(l.id)} />
                  </Typography.Text>
                </div>
                <RightOutlined style={{ color: token.colorTextTertiary }} />
              </div>
            </Card>
          ))}
        </Space>
        {status === 'confirmed' && ['none', 'pending', 'partial'].includes(String(row.reservation_state)) && (
          <Button block type="primary" loading={reserve.loading || setResult.loading} onClick={reserveNow}>
            Reservar agora
          </Button>
        )}
      </Space>
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp('/')}>
          Voltar
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {String(row.number)}
        </Typography.Title>
        <Tag>{ORDER_STATUS_LABEL[status] ?? status}</Tag>
        <Tag color="blue">{RESERVATION_LABEL[String(row.reservation_state)] ?? String(row.reservation_state)}</Tag>
        {status === 'draft' && (
          <Button type="primary" loading={confirm.loading || reserve.loading || setResult.loading} onClick={confirmAndReserve}>
            Confirmar pedido
          </Button>
        )}
        {status === 'confirmed' && ['none', 'pending'].includes(String(row.reservation_state)) && (
          <Button loading={reserve.loading || setResult.loading} onClick={reserveNow}>
            Reservar agora
          </Button>
        )}
        {cancellable && status !== 'draft' && (
          <Button danger loading={cancel.loading || release.loading} onClick={cancelWithRelease}>
            Cancelar pedido
          </Button>
        )}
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