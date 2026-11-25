import { useMemo, useState } from 'react';
import { Card, Col, Input, Row, Select, Space, Statistic, Table, Tag, Typography, theme } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { ReconciliationBanner } from '../components/ReconciliationBanner';
import { StageChip } from '../components/StageChip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { ORDER_STATUS_LABEL, RESERVATION_LABEL, formatDatePt } from '../utils/labels';

type OrderRow = {
  id: string;
  number: string;
  status: string;
  reservation_state: string;
  promised_date: string | null;
  total_minor: number;
  currency: string;
  trade_name: string | null;
  legal_name: string;
};

type LineStageAgg = { order_id: string; stage: string; stage_no: number };

export function OrdersPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [status, setStatus] = useState<string | undefined>();
  const [reservation, setReservation] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const list = useQuery<OrderRow>(
    'orders_list',
    { status, reservation_state: reservation, q: q || undefined, limit: 200, offset: 0 },
    { enabled: true },
  );
  const needsReservation = useQuery<{ id: string; number: string; account_name: string; revision: number }>(
    'orders_without_reservation',
  );
  const lineStages = useQuery<LineStageAgg>('line_status', {});

  const stageByOrder = useMemo(() => {
    const m = new Map<string, { stage: string; stage_no: number }>();
    for (const row of lineStages.rows) {
      const prev = m.get(row.order_id);
      if (!prev || row.stage_no > prev.stage_no) m.set(row.order_id, { stage: row.stage, stage_no: row.stage_no });
    }
    return m;
  }, [lineStages.rows]);

  const kpis = useMemo(() => {
    const rows = list.rows;
    const open = rows.filter((r) => !['cancelled', 'closed'].includes(r.status));
    const awaiting = needsReservation.rows.length;
    const inFulfillment = rows.filter((r) => r.status === 'in_fulfillment').length;
    const openValue = open.reduce((s, r) => s + Number(r.total_minor ?? 0), 0);
  return { openCount: open.length, awaiting, inFulfillment, openValue, currency: rows[0]?.currency ?? 'BRL' };
  }, [list.rows, needsReservation.rows]);

  const refetchAll = () => {
    list.refetch();
    needsReservation.refetch();
    lineStages.refetch();
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        Pedidos
      </Typography.Title>

      <Row gutter={[token.marginMD, token.marginMD]}>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Pedidos abertos" value={kpis.openCount} valueStyle={tabularNums} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Sem reserva" value={kpis.awaiting} valueStyle={{ ...tabularNums, color: token.colorWarning }} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic title="Em atendimento" value={kpis.inFulfillment} valueStyle={tabularNums} />
          </Card>
        </Col>
        <Col xs={12} sm={6}>
          <Card size="small">
            <Statistic
              title="Valor em aberto"
              value={formatMinor(kpis.openValue, kpis.currency)}
              valueStyle={{ ...tabularNums, fontSize: mobile ? 16 : 20 }}
            />
          </Card>
        </Col>
      </Row>

      <ReconciliationBanner orders={needsReservation.rows} onReserved={refetchAll} />

      <Space wrap style={{ width: '100%' }}>
        <Input
          placeholder="Buscar número ou cliente"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ width: mobile ? '100%' : 260 }}
          allowClear
        />
        <Select
          allowClear
          placeholder="Status"
          style={{ minWidth: 160 }}
          value={status}
          onChange={setStatus}
          options={Object.entries(ORDER_STATUS_LABEL).map(([value, label]) => ({ value, label }))}
        />
        <Select
          allowClear
          placeholder="Reserva"
          style={{ minWidth: 160 }}
          value={reservation}
          onChange={setReservation}
          options={Object.entries(RESERVATION_LABEL).map(([value, label]) => ({ value, label }))}
        />
      </Space>

      <Table<OrderRow>
        rowKey="id"
        size="middle"
        loading={list.loading}
        dataSource={list.rows}
        pagination={{ pageSize: 25, showSizeChanger: false }}
        scroll={{ x: mobile ? 800 : undefined }}
        columns={[
          {
            title: 'Pedido',
            dataIndex: 'number',
            render: (n: string, r) => (
              <Link to={`/pedidos/${r.id}`}>
                <Typography.Text strong>{n}</Typography.Text>
              </Link>
            ),
          },
          {
            title: 'Cliente',
            render: (_, r) => r.trade_name ?? r.legal_name,
          },
          {
            title: 'Status',
            dataIndex: 'status',
            render: (s: string) => <Tag>{ORDER_STATUS_LABEL[s] ?? s}</Tag>,
          },
          {
            title: 'Reserva',
            dataIndex: 'reservation_state',
            render: (s: string) => RESERVATION_LABEL[s] ?? s,
          },
          {
            title: 'Etapa itens',
            render: (_, r) => {
              const st = stageByOrder.get(r.id)?.stage;
              return st ? <StageChip stage={st} /> : <Typography.Text type="secondary">—</Typography.Text>;
            },
          },
          {
            title: 'Promessa',
            dataIndex: 'promised_date',
            render: (d: string | null) => <span style={tabularNums}>{formatDatePt(d)}</span>,
          },
          {
            title: 'Total',
            dataIndex: 'total_minor',
            align: 'right',
            render: (v: number, r) => <span style={tabularNums}>{formatMinor(v, r.currency)}</span>,
          },
        ]}
      />
    </Space>
  );
}