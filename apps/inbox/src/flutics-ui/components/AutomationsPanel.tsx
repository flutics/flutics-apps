import { useCallback, useEffect, useState } from 'react';
import { Empty, Skeleton, Table, Tag, Typography, theme } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import {
  events,
  FluticsError,
  type AppEventsDeliveriesResponse,
  type AppEventsOwnResponse,
  type EventDeliveryRow,
  type EventSubscriptionRow,
  type PublishedEventRow,
} from '@flutics/sdk';
import { ErrorState } from './ErrorState';
import { Panel } from '../components';
import { tabular } from '../text';

const EVENT_LABELS: Record<string, string> = {
  'sales.order_confirmed': 'Pedido confirmado',
  'sales.order_cancelled': 'Pedido cancelado',
  'sales.order_gate_changed': 'Liberação do pedido alterada',
  'sales.reservation_requested': 'Reserva solicitada',
  'sales.work_order_requested': 'Ordem de produção solicitada',
  'sales.delivery_recorded': 'Entrega registrada',
  'sales.product_needs_item': 'Produto precisa de item',
  'inventory.order_reserved': 'Pedido reservado',
  'inventory.po_received': 'Compra recebida',
  'inventory.receipt_reversed': 'Recebimento estornado',
  'billing.order_payment_changed': 'Pagamento do pedido alterado',
  'shipping.shipment_dispatched': 'Remessa despachada',
  'shipping.shipment_delivered': 'Remessa entregue',
};

const QUOTA_DEFER_PT =
  'Adiada: limite de entregas por minuto do espaço de trabalho; tenta de novo no próximo minuto';

function eventKey(type: string): string {
  return type.replace(/\.v\d+$/i, '');
}

export function friendlyEventType(type: string): string {
  return EVENT_LABELS[eventKey(type)] ?? type;
}

function fmtWhen(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(d);
}

function deliveryStatusTag(status: string) {
  switch (status) {
    case 'done':
      return <Tag color="success">Concluída</Tag>;
    case 'pending':
    case 'running':
      return <Tag color="processing">Pendente</Tag>;
    case 'retrying':
      return <Tag color="warning">Tentando de novo</Tag>;
    case 'dead':
      return <Tag color="error">Falhou</Tag>;
    case 'parked':
      return <Tag>Parada</Tag>;
    default:
      return <Tag>{status}</Tag>;
  }
}

function deliveryErrorText(row: EventDeliveryRow): string | null {
  if (!row.last_error) return null;
  if (row.status === 'retrying' && row.last_error.includes('deliveries_per_minute')) return QUOTA_DEFER_PT;
  return row.last_error;
}

const subColumns: ColumnsType<EventSubscriptionRow> = [
  {
    title: 'Evento',
    dataIndex: 'event_type',
    key: 'event',
    render: (t: string) => friendlyEventType(t),
  },
  { title: 'Ação', dataIndex: 'action', key: 'action' },
  {
    title: 'Estado',
    key: 'enabled',
    width: 100,
    render: (_, r) => (r.enabled ? <Tag color="success">Ativa</Tag> : <Tag>Pausada</Tag>),
  },
  {
    title: 'Contadores',
    key: 'counts',
    render: (_, r) => (
      <span style={tabular}>
        {r.done} concluídas · {r.pending} pendentes · {r.retrying} tentando de novo · {r.dead} falhas · {r.parked}{' '}
        paradas
      </span>
    ),
  },
  {
    title: 'Última execução',
    key: 'last',
    width: 140,
    render: (_, r) => fmtWhen(r.last_run_at),
  },
];

const deliveryColumns: ColumnsType<EventDeliveryRow> = [
  {
    title: 'Evento',
    dataIndex: 'event_type',
    key: 'event',
    render: (t: string) => friendlyEventType(t),
  },
  { title: 'Ação', dataIndex: 'action', key: 'action' },
  {
    title: 'Status',
    dataIndex: 'status',
    key: 'status',
    width: 130,
    render: (s: string) => deliveryStatusTag(s),
  },
  {
    title: 'Detalhe',
    key: 'detail',
    render: (_, r) => {
      const err = deliveryErrorText(r);
      if (err) {
        return (
          <Typography.Text type={r.status === 'dead' ? 'danger' : 'secondary'} style={{ fontSize: 13 }}>
            {err}
          </Typography.Text>
        );
      }
      return (
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          {fmtWhen(r.updated_at)}
        </Typography.Text>
      );
    },
  },
];

const publishedColumns: ColumnsType<PublishedEventRow> = [
  {
    title: 'Tipo',
    dataIndex: 'type',
    key: 'type',
    render: (t: string) => friendlyEventType(t),
  },
  { title: 'Assunto', dataIndex: 'subject', key: 'subject', ellipsis: true },
  {
    title: 'Quando',
    dataIndex: 'created_at',
    key: 'created_at',
    width: 140,
    render: (v: string) => fmtWhen(v),
  },
];

type LoadState = {
  loading: boolean;
  error: FluticsError | null;
  own: AppEventsOwnResponse | null;
  deliveries: AppEventsDeliveriesResponse | null;
};

export function AutomationsPanel() {
  const { token } = theme.useToken();
  const [state, setState] = useState<LoadState>({ loading: true, error: null, own: null, deliveries: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const [own, deliveries] = await Promise.all([events.own(), events.deliveries({ limit: 50 })]);
      setState({ loading: false, error: null, own, deliveries });
    } catch (e) {
      const err = e instanceof FluticsError ? e : new FluticsError('Falha ao carregar automações', 0);
      setState({ loading: false, error: err, own: null, deliveries: null });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.loading && !state.own) {
    return (
      <Panel title="Inscrições">
        <Skeleton active paragraph={{ rows: 4 }} />
      </Panel>
    );
  }

  if (state.error) {
    const forbidden = state.error.status === 403;
    return (
      <Panel>
        <ErrorState
          title={forbidden ? 'Sem permissão' : 'Não foi possível carregar'}
          description={
            forbidden
              ? 'Você precisa de permissão para ler este app para ver as automações.'
              : 'Não foi possível consultar eventos e entregas. Tente novamente.'
          }
          onRetry={() => void load()}
          loading={state.loading}
        />
      </Panel>
    );
  }

  const subs = state.own?.subscriptions ?? [];
  const dels = state.deliveries?.deliveries ?? [];
  const published = state.deliveries?.published ?? [];
  const allEmpty = !subs.length && !dels.length && !published.length;

  if (allEmpty) {
    return (
      <Panel>
        <Empty description="Nenhuma automação configurada neste app." />
      </Panel>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Panel title="Inscrições neste app" padded={subs.length > 0}>
        {subs.length ? (
          <Table
            className="inv-root"
            size="small"
            rowKey="id"
            columns={subColumns}
            dataSource={subs}
            pagination={false}
            scroll={{ x: 720 }}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Este app não consome eventos de outros apps." />
        )}
      </Panel>
      <Panel title="Entregas recentes" padded={dels.length > 0}>
        {dels.length ? (
          <Table
            className="inv-root"
            size="small"
            rowKey="id"
            columns={deliveryColumns}
            dataSource={dels}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 640 }}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Nenhuma entrega recente." />
        )}
      </Panel>
      <Panel title="Eventos publicados por este app" padded={published.length > 0}>
        {published.length ? (
          <Table
            className="inv-root"
            size="small"
            rowKey={(r) => `${r.type}-${r.subject}-${r.created_at}`}
            columns={publishedColumns}
            dataSource={published}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 480 }}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Este app ainda não publicou eventos." />
        )}
      </Panel>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: 0, color: token.colorTextTertiary }}>
        Somente leitura — contadores e status das automações deste app. Payloads dos eventos não são exibidos.
      </Typography.Paragraph>
    </div>
  );
}