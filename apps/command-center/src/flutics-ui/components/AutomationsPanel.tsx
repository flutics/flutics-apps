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
  formatDate,
} from '@flutics/sdk';
import { ErrorState } from './ErrorState';
import { Panel } from '../components';
import { tabular } from '../text';
import { t } from '../i18n';

const EVENT_LABELS: Record<string, string> = {
  'sales.order_confirmed': 'Order confirmed',
  'sales.order_cancelled': 'Order cancelled',
  'sales.order_gate_changed': 'Order gate changed',
  'sales.reservation_requested': 'Reservation requested',
  'sales.work_order_requested': 'Work order requested',
  'sales.delivery_recorded': 'Delivery recorded',
  'sales.product_needs_item': 'Product needs item',
  'inventory.order_reserved': 'Order reserved',
  'inventory.po_received': 'Purchase received',
  'inventory.receipt_reversed': 'Receipt reversed',
  'billing.order_payment_changed': 'Order payment changed',
  'shipping.shipment_dispatched': 'Shipment dispatched',
  'shipping.shipment_delivered': 'Shipment delivered',
};

function eventKey(type: string): string {
  return type.replace(/\.v\d+$/i, '');
}

export function friendlyEventType(type: string): string {
  const key = EVENT_LABELS[eventKey(type)];
  return key ? t(key) : type;
}

function fmtWhen(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return formatDate(iso, { dateStyle: 'short', timeStyle: 'short' });
}

function deliveryStatusTag(status: string) {
  switch (status) {
    case 'done':
      return <Tag color="success">{t('Done')}</Tag>;
    case 'pending':
    case 'running':
      return <Tag color="processing">{t('Pending')}</Tag>;
    case 'retrying':
      return <Tag color="warning">{t('Retrying')}</Tag>;
    case 'dead':
      return <Tag color="error">{t('Failed')}</Tag>;
    case 'parked':
      return <Tag>{t('Parked')}</Tag>;
    default:
      return <Tag>{status}</Tag>;
  }
}

function deliveryErrorText(row: EventDeliveryRow): string | null {
  if (!row.last_error) return null;
  if (row.status === 'retrying' && row.last_error.includes('deliveries_per_minute')) return t('Deferred: workspace deliveries_per_minute quota exceeded; retrying next minute');
  return row.last_error;
}

const subColumns = (): ColumnsType<EventSubscriptionRow> => [
  {
    title: t('Event'),
    dataIndex: 'event_type',
    key: 'event',
    render: (t: string) => friendlyEventType(t),
  },
  { title: t('Action'), dataIndex: 'action', key: 'action' },
  {
    title: t('State'),
    key: 'enabled',
    width: 100,
    render: (_, r) => (r.enabled ? <Tag color="success">{t('Active')}</Tag> : <Tag>{t('Paused')}</Tag>),
  },
  {
    title: t('Counters'),
    key: 'counts',
    render: (_, r) => (
      <span style={tabular}>
        {t('{{done}} completed · {{pending}} pending · {{retrying}} retrying · {{dead}} failed · {{parked}} parked', {
          done: r.done, pending: r.pending, retrying: r.retrying, dead: r.dead, parked: r.parked,
        })}
      </span>
    ),
  },
  {
    title: t('Last run'),
    key: 'last',
    width: 140,
    render: (_, r) => fmtWhen(r.last_run_at),
  },
];

const deliveryColumns = (): ColumnsType<EventDeliveryRow> => [
  {
    title: t('Event'),
    dataIndex: 'event_type',
    key: 'event',
    render: (t: string) => friendlyEventType(t),
  },
  { title: t('Action'), dataIndex: 'action', key: 'action' },
  {
    title: t('Status'),
    dataIndex: 'status',
    key: 'status',
    width: 130,
    render: (s: string) => deliveryStatusTag(s),
  },
  {
    title: t('Detail'),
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

const publishedColumns = (): ColumnsType<PublishedEventRow> => [
  {
    title: t('Type'),
    dataIndex: 'type',
    key: 'type',
    render: (t: string) => friendlyEventType(t),
  },
  { title: t('Subject'), dataIndex: 'subject', key: 'subject', ellipsis: true },
  {
    title: t('When'),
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
      const err = e instanceof FluticsError ? e : new FluticsError(t('Could not load automations'), 0);
      setState({ loading: false, error: err, own: null, deliveries: null });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.loading && !state.own) {
    return (
      <Panel title={t('Subscriptions')}>
        <Skeleton active paragraph={{ rows: 4 }} />
      </Panel>
    );
  }

  if (state.error) {
    const forbidden = state.error.status === 403;
    return (
      <Panel>
        <ErrorState
          title={forbidden ? t('No permission') : t('Could not load')}
          description={
            forbidden
              ? t('You need permission to read this app to see its automations.')
              : t('Could not query events and deliveries. Try again.')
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
        <Empty description={t('No automations configured in this app.')} />
      </Panel>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <Panel title={t('Subscriptions in this app')} padded={subs.length > 0}>
        {subs.length ? (
          <Table
            className="inv-root"
            size="small"
            rowKey="id"
            columns={subColumns()}
            dataSource={subs}
            pagination={false}
            scroll={{ x: 720 }}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('This app does not consume events from other apps.')} />
        )}
      </Panel>
      <Panel title={t('Recent deliveries')} padded={dels.length > 0}>
        {dels.length ? (
          <Table
            className="inv-root"
            size="small"
            rowKey="id"
            columns={deliveryColumns()}
            dataSource={dels}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 640 }}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('No recent deliveries.')} />
        )}
      </Panel>
      <Panel title={t('Events published by this app')} padded={published.length > 0}>
        {published.length ? (
          <Table
            className="inv-root"
            size="small"
            rowKey={(r) => `${r.type}-${r.subject}-${r.created_at}`}
            columns={publishedColumns()}
            dataSource={published}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ x: 480 }}
          />
        ) : (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t('This app has not published any events yet.')} />
        )}
      </Panel>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, margin: 0, color: token.colorTextTertiary }}>
        {t('Read-only — counters and status for this app automations. Event payloads are not shown.')}
      </Typography.Paragraph>
    </div>
  );
}