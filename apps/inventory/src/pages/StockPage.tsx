import { useMemo, useState } from 'react';
import { Button, Card, Col, Input, Progress, Row, Select, Space, Table, Tabs, Typography, theme } from 'antd';
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import { Link, navigateApp, toast, useAction, useQuery } from '@flutics/sdk';
import { SituationTag } from '../components/SituationTag';
import { SampleDataBar } from '../components/SampleDataBar';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { saveCsv } from '../utils/csv';
import { ITEM_KIND, formatQty } from '../utils/labels';
import { tabularNums } from '../utils/money';

type KpiRow = {
  active_items: number;
  below_min: number;
  stockouts: number;
  alerts_open: number;
  drafts_open: number;
};

type StockRow = {
  id: string;
  sku: string;
  name: string;
  kind: string;
  uom: string;
  min_qty: number;
  on_hand: number;
  reserved: number;
  available: number;
  incoming_qty: number;
  situation: string;
};

type LocRow = { id: string; code: string; name: string };

const FILTERS = [
  { value: 'all', label: 'Todos' },
  { value: 'attention', label: 'Precisa de atenção' },
  { value: 'raw_material', label: 'Matéria-prima' },
  { value: 'component', label: 'Componentes' },
  { value: 'finished_good', label: 'Acabados' },
];

export function StockPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [locationId, setLocationId] = useState<string | undefined>();
  const kpis = useQuery<KpiRow>('stock_kpis');
  const locations = useQuery<LocRow>('locations_list');
  const list = useQuery<StockRow>(
    'stock_list',
    { filter, q: q || undefined, location_id: locationId, limit: 50, offset: 0 },
    { enabled: true },
  );
  const replenish = useAction('generate_purchase_drafts');

  const k = kpis.rows[0];

  const columns = useMemo(
    () => [
      {
        title: 'Item',
        dataIndex: 'name',
        render: (_: string, row: StockRow) => (
          <Link to={`/item/${row.id}`}>
            <Typography.Text strong>{row.name}</Typography.Text>
            <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
              {row.sku}
            </Typography.Text>
          </Link>
        ),
      },
      { title: 'Tipo', dataIndex: 'kind', render: (v: string) => ITEM_KIND[v] ?? v },
      { title: 'Em estoque', dataIndex: 'on_hand', align: 'right' as const, render: (v: number) => <span style={tabularNums}>{formatQty(v)}</span> },
      { title: 'Reservado', dataIndex: 'reserved', align: 'right' as const, render: (v: number) => <span style={tabularNums}>{formatQty(v)}</span> },
      { title: 'Disponível', dataIndex: 'available', align: 'right' as const, render: (v: number) => <span style={tabularNums}>{formatQty(v)}</span> },
      { title: 'Mínimo', dataIndex: 'min_qty', align: 'right' as const, render: (v: number, row: StockRow) => <span style={tabularNums}>{formatQty(v, row.uom)}</span> },
      { title: 'A receber', dataIndex: 'incoming_qty', align: 'right' as const, render: (v: number) => <span style={tabularNums}>{v ? formatQty(v) : '—'}</span> },
      { title: 'Situação', dataIndex: 'situation', render: (v: string) => <SituationTag situation={v} /> },
    ],
    [],
  );

  const exportCsv = async () => {
    const rows = list.rows.map((r) => [
      r.sku,
      r.name,
      ITEM_KIND[r.kind] ?? r.kind,
      r.on_hand,
      r.reserved,
      r.available,
      r.min_qty,
      r.incoming_qty,
      r.situation,
    ]);
    await saveCsv('estoque.csv', ['SKU', 'Nome', 'Tipo', 'Em estoque', 'Reservado', 'Disponível', 'Mínimo', 'A receber', 'Situação'], rows);
    toast('CSV exportado');
  };

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <Typography.Title level={4} style={{ margin: 0 }}>
          Estoque
        </Typography.Title>
        <Space wrap>
          <Button icon={<DownloadOutlined />} onClick={exportCsv}>
            Exportar CSV
          </Button>
          <Button
            loading={replenish.loading}
            onClick={async () => {
              await replenish.run({ scope: 'low_stock' });
              toast('Minuta gerada');
              navigateApp('/minutas');
            }}
          >
            Gerar minuta
          </Button>
          <Button type="primary" onClick={() => navigateApp('/movimentar')}>
            Movimentar
          </Button>
          <Button icon={<PlusOutlined />}>Novo item</Button>
        </Space>
      </div>

      <SampleDataBar />

      <Row gutter={[12, 12]}>
        {[
          { label: 'Itens ativos', value: k?.active_items ?? '—' },
          { label: 'Abaixo do mínimo', value: k?.below_min ?? '—' },
          { label: 'Sem estoque ou com falta', value: k?.stockouts ?? '—' },
          { label: 'Alertas abertos', value: k?.alerts_open ?? '—' },
          { label: 'Minutas abertas', value: k?.drafts_open ?? '—' },
        ].map((c) => (
          <Col xs={12} md={8} lg={4} key={c.label}>
            <Card size="small" styles={{ body: { padding: token.paddingSM } }}>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {c.label}
              </Typography.Text>
              <div style={{ ...tabularNums, fontSize: 22, fontWeight: 600 }}>{c.value}</div>
            </Card>
          </Col>
        ))}
      </Row>

      <Tabs activeKey={filter} onChange={setFilter} items={FILTERS.map((f) => ({ key: f.value, label: f.label }))} size="small" />
      <Space wrap>
        <Input.Search placeholder="Buscar SKU ou nome" allowClear onSearch={setQ} style={{ width: 220 }} />
        <Select
          allowClear
          placeholder="Local: Matriz"
          style={{ width: 180 }}
          options={locations.rows.map((l) => ({ value: l.id, label: l.name }))}
          value={locationId}
          onChange={setLocationId}
        />
      </Space>

      {mobile ? (
        <Space direction="vertical" style={{ width: '100%' }}>
          {list.rows.map((row) => (
            <Card key={row.id} size="small">
              <Link to={`/item/${row.id}`}>
                <Typography.Text strong>{row.name}</Typography.Text>
              </Link>
              <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                {row.sku}
              </Typography.Text>
              <div style={{ marginTop: 8 }}>
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  Disponível {formatQty(row.available, row.uom)} / mín. {formatQty(row.min_qty, row.uom)}
                </Typography.Text>
                <Progress
                  percent={Math.min(100, (Number(row.available) / Math.max(Number(row.min_qty), 1)) * 100)}
                  showInfo={false}
                  strokeColor={row.situation === 'ok' ? token.colorSuccess : token.colorWarning}
                />
              </div>
              <SituationTag situation={row.situation} />
            </Card>
          ))}
        </Space>
      ) : (
        <Table rowKey="id" loading={list.loading} dataSource={list.rows} columns={columns} pagination={{ pageSize: 50 }} size="middle" />
      )}
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        Disponível = em estoque − reservado
      </Typography.Text>
    </Space>
  );
}