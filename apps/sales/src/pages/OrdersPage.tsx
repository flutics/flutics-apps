import { useMemo, useState } from 'react';
import { Button, Input, Select, Space, Table, theme } from 'antd';
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { useDebounced, useRefetchOnChange } from '../flutics-ui';
import { OrderForm } from '../components/orderForms';
import { exportCsv } from '../utils/exportCsv';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../components/ui';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { MetricStrip } from '../components/MetricStrip';
import { ReconciliationBanner } from '../components/ReconciliationBanner';
import { ReservationChip } from '../components/ReservationChip';
import { StageChipGroup } from '../components/StageChipGroup';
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
  payment_hold: boolean;
};

type LineStageAgg = { order_id: string; stage: string; stage_no: number };

const STATUS_TABS = [
  { key: 'open', label: 'Abertos' },
  { key: 'draft', label: 'Rascunho' },
  { key: 'delivered', label: 'Entregues' },
  { key: 'cancelled', label: 'Cancelados' },
  { key: 'all', label: 'Todos' },
];

function matchesTab(status: string, tab: string) {
  if (tab === 'all') return true;
  if (tab === 'draft') return status === 'draft';
  if (tab === 'cancelled') return status === 'cancelled';
  if (tab === 'delivered') return status === 'delivered' || status === 'closed';
  return !['cancelled', 'closed', 'draft'].includes(status);
}

export function OrdersPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [statusTab, setStatusTab] = useState('all');
  const [reservation, setReservation] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<OrderRow>('orders_list', { reservation_state: reservation, q: term || undefined, limit: 200, offset: 0 });
  const needsReservation = useQuery<{ id: string; number: string; account_name: string; revision: number }>(
    'orders_without_reservation',
  );
  const lineStages = useQuery<LineStageAgg>('line_status', {});
  useRefetchOnChange(list, needsReservation, lineStages);

  const stagesByOrder = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const row of lineStages.rows) {
      const listStages = m.get(row.order_id) ?? [];
      listStages.push(row.stage);
      m.set(row.order_id, listStages);
    }
    return m;
  }, [lineStages.rows]);

  const filteredRows = useMemo(() => {
    return list.rows.filter((r) => matchesTab(r.status, statusTab));
  }, [list.rows, statusTab]);

  const kpis = useMemo(() => {
    const rows = list.rows;
    const open = rows.filter((r) => !['cancelled', 'closed', 'draft'].includes(r.status));
    const awaiting = needsReservation.rows.length;
    const openValue = open.reduce((s, r) => s + Number(r.total_minor ?? 0), 0);
    const shortLines = lineStages.rows.filter((l) => l.stage === 'pedido' || l.stage === 'pecas_reservadas').length;
    const dueSoon = open.filter((r) => {
      if (!r.promised_date) return false;
      const d = new Date(r.promised_date).getTime();
      const now = Date.now();
      return d >= now && d - now < 7 * 864e5;
    }).length;
    return {
      openCount: open.length,
      openValue,
      awaiting,
      shortLines,
      dueSoon,
      currency: rows[0]?.currency ?? 'BRL',
    };
  }, [list.rows, needsReservation.rows, lineStages.rows]);

  const onExport = () =>
    exportCsv(
      'pedidos.csv',
      ['Pedido', 'Cliente', 'Status', 'Reserva', 'Entrega prometida', 'Valor', 'Moeda'],
      filteredRows.map((r) => [r.number, r.trade_name ?? r.legal_name, ORDER_STATUS_LABEL[r.status], RESERVATION_LABEL[r.reservation_state], r.promised_date, Number(r.total_minor) / 100, r.currency]),
    );

  const filtered = Boolean(term || reservation || statusTab !== 'all');
  const clearFilters = () => {
    setStatusTab('all');
    setReservation(undefined);
    setQ('');
  };

  const fallback = queryFallback(list, 'Pedidos');
  if (fallback) {
    return fallback;
  }

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Pedidos"
        subtitle="Pedidos confirmados, produção e entrega ligados ao estoque."
        extra={
          <>
            <Button icon={<DownloadOutlined />} onClick={onExport} disabled={!filteredRows.length}>
              Exportar CSV
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Novo pedido
            </Button>
          </>
        }
      />

      <MetricStrip
        compact={mobile}
        items={[
          { label: 'Pedidos abertos', value: kpis.openCount },
          { label: 'Valor em aberto', value: formatMinor(kpis.openValue, kpis.currency) },
          { label: 'Aguardando reserva', value: kpis.awaiting, emphasize: kpis.awaiting ? 'warning' : 'default' },
          { label: 'Itens aguardando produção', value: kpis.shortLines },
          { label: 'Entrega nos próximos 7 dias', value: kpis.dueSoon },
        ]}
      />

      <ReconciliationBanner orders={needsReservation.rows} />

      <ListSegmentTabs tabs={STATUS_TABS} active={statusTab} onChange={setStatusTab} />

      <Space wrap style={{ width: '100%', marginTop: token.marginSM }}>
        <Input
          placeholder="Buscar pedido ou cliente"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ width: mobile ? '100%' : 280 }}
          allowClear
        />
        <Select
          allowClear
          placeholder="Reserva: todas"
          style={{ minWidth: 160 }}
          value={reservation}
          onChange={setReservation}
          options={[
            { value: 'pending', label: 'Pendente' },
            { value: 'partial', label: 'Parcial' },
            { value: 'full', label: 'Completa' },
            { value: 'none', label: 'Sem reserva' },
          ]}
        />
      </Space>

      {!filteredRows.length && !list.loading ? (
        <Panel>
          {filtered ? (
            <EmptyState title="Nenhum pedido encontrado" description="Ajuste a busca ou os filtros." action={{ label: 'Limpar filtros', onClick: clearFilters }} />
          ) : (
            <EmptyState title="Nenhum pedido" description="Confirme um orçamento ou crie um pedido direto." action={{ label: 'Novo pedido', onClick: () => setCreating(true) }} />
          )}
        </Panel>
      ) : (
        <Table<OrderRow>
          rowKey="id"
          size="middle"
          loading={list.loading}
          dataSource={filteredRows}
          pagination={{ pageSize: 10, showTotal: (t, range) => `${range[0]}-${range[1]} de ${t}` }}
          scroll={{ x: mobile ? 980 : undefined }}
          sticky={{ offsetHeader: 0 }}
          locale={{ emptyText: 'Nenhum pedido' }}
          columns={[
            {
              title: 'Pedido',
              dataIndex: 'number',
              fixed: mobile ? undefined : 'left',
              render: (n: string, r) => (
                <Link to={`/pedidos/${r.id}`}>
                  <span style={{ color: token.colorPrimary, fontWeight: 600 }}>{n}</span>
                </Link>
              ),
            },
            {
              title: 'Cliente',
              render: (_, r) => r.trade_name ?? r.legal_name,
            },
            {
              title: 'Valor',
              dataIndex: 'total_minor',
              align: 'right',
              render: (v: number, r) => <span style={tabularNums}>{formatMinor(v, r.currency)}</span>,
            },
            {
              title: 'Entrega prometida',
              dataIndex: 'promised_date',
              render: (d: string | null) => <span style={tabularNums}>{formatDatePt(d)}</span>,
            },
            {
              title: 'Situação',
              dataIndex: 'payment_hold',
              render: (h: boolean) => (h ? <Pill tone="warning">Aguardando pagamento</Pill> : null),
            },
            {
              title: 'Reserva',
              dataIndex: 'reservation_state',
              render: (s: string) => <ReservationChip state={s} />,
            },
            {
              title: 'Itens por etapa',
              render: (_, r) => <StageChipGroup stages={stagesByOrder.get(r.id) ?? []} />,
            },
          ]}
        />
      )}
      <OrderForm open={creating} onClose={() => setCreating(false)} />
    </Space>
  );
}