import { t } from '../i18n';
import { useState } from 'react';
import { Button, Card, Col, DatePicker, Empty, Form, Input, InputNumber, Progress, Row, Space, Table, Typography, theme } from 'antd';
import {
  ArrowLeftOutlined,
  LinkOutlined,
} from '@ant-design/icons';
import dayjs, { type Dayjs } from 'dayjs';
import { Link, action, navigateApp, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, blankToNull, notifyChanged, useRefetchOnChange } from '../flutics-ui';
import { EntityAvatar } from '../components/EntityAvatar';
import { LineTimeline } from '../components/LineTimeline';
import { PageHeader, queryFallback } from '../components/ui';
import { StageChip } from '../components/StageChip';
import { assemblyUnitsInProgress } from '../domain/assemblyProgress';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { MOVEMENT_KIND_LABEL, formatDatePt, formatDateShort, formatDateTimeShort, formatQty } from '../utils/labels';

type LineStatusRow = {
  order_status: string;
  line_id: string;
  order_id: string;
  order_number: string;
  line_no: number;
  product_code: string;
  product_name: string;
  product_finish?: string | null;
  line_description?: string | null;
  qty: number;
  uom: string;
  delivered_qty: number;
  finished_qty?: number;
  stage: string;
  stage_no: number;
  make_policy?: string;
  reserved_pct: number | null;
  reserved_complete_at: string | null;
  assembly_started_at: string | null;
  finished_at: string | null;
  shipped_at: string | null;
  confirmed_at?: string | null;
  promised_date?: string | null;
  line_total_minor?: number;
  currency?: string;
  account_name?: string | null;
  bom_revision?: number | null;
  component_count?: number | null;
  components_reserved?: number | null;
};

type AvailRow = {
  item_id: string;
  sku: string;
  item_name: string;
  qty_required: number;
  reserved: number;
  consumed_movement: number;
};

type MovementRow = {
  id: string;
  number: string;
  kind: string;
  qty: number;
  created_at: string;
};

type SiblingLine = {
  id: string;
  line_no: number;
  product_name: string | null;
  product_code: string | null;
};

type SiblingStage = {
  line_id: string;
  stage: string;
  qty?: number;
  uom?: string;
  finished_qty?: number;
  components_reserved?: number | null;
  component_count?: number | null;
};

export function LineItemPage({ orderId, lineId }: { orderId: string; lineId: string }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [delivering, setDelivering] = useState(false);
  const status = useQuery<LineStatusRow>('line_status', { order_id: orderId, line_id: lineId });
  const availability = useQuery<AvailRow>('line_availability', { line_id: lineId });
  const movements = useQuery<MovementRow>('line_movements', { line_id: lineId });
  const siblings = useQuery<SiblingLine>('order_lines', { order_id: orderId });
  const siblingStages = useQuery<SiblingStage>('line_status', { order_id: orderId });
  const events = useQuery<{ kind: string; at: string; by_name: string | null }>('order_events_list', { order_id: orderId });

  useRefetchOnChange(status, availability, movements, siblingStages, events);
  const row = status.rows[0];
  const confirmEvt = events.rows.find((e) => e.kind === 'confirmed');

  const fallback = queryFallback(status, t('Order item'));
  if (fallback) return fallback;
  if (!row) return <Typography.Text type="danger">{t('Item not found')}</Typography.Text>;

  const currency = row.currency ?? 'BRL';
  const remaining = Number(row.qty) - Number(row.delivered_qty);
  const assemblyInProgress = assemblyUnitsInProgress(
    Number(row.qty),
    Number(row.finished_qty ?? 0),
    availability.rows,
  );
  const finishedQty = Number(row.finished_qty ?? 0);

  const deliverable = remaining > 0 && !['draft', 'cancelled', 'closed'].includes(row.order_status);
  const delivery = (
    <FormDrawer<{ qty: number; delivered_on: Dayjs; received_by?: string }>
      open={delivering}
      title={t('Register delivery')}
      submitLabel={t('Register delivery')}
      onClose={() => setDelivering(false)}
      initialValues={{ qty: remaining, delivered_on: dayjs() }}
      onSubmit={async (v, clientRef) => {
        await action('record_delivery', { order_line_id: lineId, client_ref: clientRef, ...blankToNull({ ...v, delivered_on: v.delivered_on.format('YYYY-MM-DD') }) });
        toast(t('Delivery recorded'));
        notifyChanged();
      }}
    >
      <Form.Item name="qty" label={t('Quantity delivered')} rules={[{ required: true, message: t('Enter the quantity') }]} extra={t('Remaining to deliver: {{qty}}', { qty: formatQty(remaining, row.uom) })}>
        <InputNumber min={0.0001} max={remaining} decimalSeparator="," style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="delivered_on" label={t('Date')} rules={[{ required: true }]}>
        <DatePicker format="DD/MM/YYYY" allowClear={false} style={{ width: '100%' }} />
      </Form.Item>
      <Form.Item name="received_by" label={t('Received by')}>
        <Input maxLength={200} />
      </Form.Item>
    </FormDrawer>
  );

  const timelineRow = {
    ...row,
    assembly_in_progress: assemblyInProgress,
    confirmed_by: confirmEvt?.by_name ?? null,
  };

  const stageMap = new Map(siblingStages.rows.map((s) => [s.line_id, s]));
  const otherLines = siblings.rows.filter((l) => l.id !== lineId);

  const reservedSummary =
    row.component_count != null
      ? `${row.components_reserved ?? 0} de ${row.component_count}`
      : `${Math.round(Number(row.reserved_pct ?? 0))}%`;

  const movementItems = movements.rows.map((m) => ({
    key: m.id,
    label: MOVEMENT_KIND_LABEL[m.kind] ?? m.kind,
    meta: formatDateTimeShort(m.created_at),
    ref: m.number,
  }));

  if (mobile) {
    return (
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp(`/pedidos/${orderId}`)} style={{ paddingLeft: 0 }}>
          Item {row.line_no} · {row.order_number}
        </Button>
        <Card styles={{ body: { padding: 16 } }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <EntityAvatar label={row.product_code ?? row.product_name} id={row.line_id} size={48} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <Typography.Text strong style={{ display: 'block', fontSize: 17 }}>
                {row.product_name}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                {[row.product_finish ?? row.line_description, formatQty(Number(row.qty), row.uom)].filter(Boolean).join(' · ')}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                {row.account_name}
              </Typography.Text>
            </div>
            <div style={{ textAlign: 'right' }}>
              <StageChip stage={row.stage} />
              {row.promised_date && (
                <Typography.Text type="secondary" style={{ display: 'block', fontSize: 11, marginTop: 4 }}>
                  {t('promised {{date}}', { date: formatDateShort(row.promised_date) })}
                </Typography.Text>
              )}
            </div>
          </div>
        </Card>
        <LineTimeline row={timelineRow} />
        <Card title={t('Components')} extra={row.bom_revision != null ? <Typography.Text type="secondary">BOM rev. {row.bom_revision}</Typography.Text> : null}>
          <Typography.Text type="secondary">{t('Reserved')}</Typography.Text>
          <div style={{ ...tabularNums, fontWeight: 700, fontSize: 18 }}>{reservedSummary}</div>
          {assemblyInProgress > 0 && (
            <>
              <Typography.Text type="secondary" style={{ display: 'block', marginTop: 12 }}>
                {t('Consumed in assembly')}
              </Typography.Text>
              <div style={{ ...tabularNums, fontWeight: 700, fontSize: 18 }}>{t('{{n}} sets', { n: assemblyInProgress })}</div>
            </>
          )}
        </Card>
        {deliverable && (
          <Button type="primary" block onClick={() => setDelivering(true)}>
            {t('Register delivery')}
          </Button>
        )}
        {delivery}
      </Space>
    );
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title={
          <span>
            Acompanhamento do item{' '}
            <Typography.Text type="secondary" style={{ fontWeight: 400, fontSize: 16 }}>
              / {row.order_number} / item {row.line_no}
            </Typography.Text>
          </span>
        }
        extra={
          <>
            {deliverable && (
              <Button type="primary" onClick={() => setDelivering(true)}>
                {t('Register delivery')}
              </Button>
            )}
          </>
        }
      />

      <Card styles={{ body: { padding: token.paddingLG } }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: token.marginLG, alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', gap: 16, flex: '1 1 320px', minWidth: 0 }}>
            <EntityAvatar label={row.product_code ?? row.product_name} id={row.line_id} size={56} />
            <div>
              <Typography.Title level={4} style={{ margin: 0 }}>
                {row.product_name}
                {row.product_finish || row.line_description ? (
                  <Typography.Text type="secondary" style={{ fontWeight: 400 }}>
                    {' '}
                    · {row.product_finish ?? row.line_description}
                  </Typography.Text>
                ) : null}
              </Typography.Title>
              <Typography.Text type="secondary">
                {row.product_code} · {formatQty(Number(row.qty), row.uom)} · {t('item {{line}} of {{order}}', { line: row.line_no, order: row.order_number })} ·{' '}
                {row.account_name}
              </Typography.Text>
            </div>
          </div>
          <Space direction="vertical" size={4} style={{ textAlign: 'right' }}>
            {row.promised_date && (
              <Typography.Text type="secondary">
                {t('Promised delivery:')} <span style={tabularNums}>{formatDatePt(row.promised_date)}</span>
              </Typography.Text>
            )}
            {row.line_total_minor != null && (
              <Typography.Text>
                {t('Item value:')}{' '}
                <span style={{ ...tabularNums, fontWeight: 600 }}>{formatMinor(Number(row.line_total_minor), currency)}</span>
              </Typography.Text>
            )}
          </Space>
        </div>
        <div style={{ marginTop: token.marginLG }}>
          <LineTimeline row={timelineRow} />
        </div>
      </Card>

      <Row gutter={[16, 16]}>
        <Col xs={24} md={12}>
          <Card
            title={t('Components')}
            extra={row.bom_revision != null ? <Typography.Text type="secondary">BOM rev. {row.bom_revision}</Typography.Text> : null}
            style={{ height: '100%' }}
          >
            {availability.rows.length === 0 ? (
              <Empty description={t('No list of materials')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {availability.rows.map((c) => {
                  const consumed = Number(c.consumed_movement ?? 0);
                  const reserved = Number(c.reserved ?? 0);
                  return (
                    <div key={c.item_id}>
                      <Typography.Text strong style={{ display: 'block' }}>
                        {c.item_name}
                      </Typography.Text>
                      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                        {formatQty(Number(c.qty_required))} ·{' '}
                        {consumed > 0 && <span>{t('{{n}} consumed', { n: formatQty(consumed) })} · </span>}
                        {t('{{n}} reserved', { n: formatQty(reserved) })}
                      </Typography.Text>
                    </div>
                  );
                })}
              </Space>
            )}
          </Card>
        </Col>
        <Col xs={24} md={12}>
          <Card title={t('Movements')} style={{ height: '100%' }}>
            {movementItems.length === 0 ? (
              <Empty description={t('No movements yet')} image={Empty.PRESENTED_IMAGE_SIMPLE} />
            ) : (
              <Space direction="vertical" size="middle" style={{ width: '100%' }}>
                {movementItems.map((m) => (
                  <div key={m.key}>
                    <Typography.Text strong>{m.label}</Typography.Text>
                    <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                      {m.meta}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>{m.ref}</Typography.Text>
                  </div>
                ))}
                {row.stage === 'em_montagem' && (
                  <div style={{ marginTop: token.marginSM }}>
                    <Typography.Text strong style={{ fontSize: 12, display: 'block' }}>
                      {t('Assembly')}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {t('{{done}} of {{total}} in assembly · {{finished}} finished', { done: formatQty(assemblyInProgress), total: formatQty(Number(row.qty), row.uom === 'un' ? t('parts') : row.uom), finished: formatQty(finishedQty) })}
                    </Typography.Text>
                    <Progress
                      percent={lineQtyPercent(assemblyInProgress, Number(row.qty))}
                      showInfo={false}
                      strokeColor="#6D28D9"
                      size="small"
                    />
                  </div>
                )}
              </Space>
            )}
          </Card>
        </Col>
      </Row>

      {otherLines.length > 0 && (
        <Card title={t('Other order items')}>
          <Table<SiblingLine>
            rowKey="id"
            pagination={false}
            dataSource={otherLines}
            columns={[
              {
                title: 'Item',
                render: (_, l) => (
                  <Link to={`/pedidos/${orderId}/itens/${l.id}`}>
                    <Typography.Text strong>{l.product_name ?? l.product_code}</Typography.Text>
                  </Link>
                ),
              },
              {
                title: 'Status',
                render: (_, l) => {
                  const st = stageMap.get(l.id);
                  const hint =
                    st?.stage === 'pecas_reservadas' && st.component_count
                      ? t('{{done}} of {{total}} components', { done: st.components_reserved, total: st.component_count })
                      : st?.stage === 'pedido'
                        ? t('lack of material')
                        : st?.stage === 'em_estoque' && st.qty != null
                          ? t('{{done}} of {{total}} picked', { done: st.finished_qty ?? st.qty, total: st.qty })
                          : undefined;
                  return (
                    <Space direction="vertical" size={0}>
                      <StageChip stage={st?.stage} />
                      {hint && (
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {hint}
                        </Typography.Text>
                      )}
                    </Space>
                  );
                },
              },
              {
                title: '',
                width: 40,
                render: (_, l) => (
                  <Link to={`/pedidos/${orderId}/itens/${l.id}`}>
                    <LinkOutlined />
                  </Link>
                ),
              },
            ]}
          />
        </Card>
      )}
      {delivery}
    </Space>
  );
}

function lineQtyPercent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((part / total) * 100));
}