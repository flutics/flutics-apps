import { Button, Card, Descriptions, Space, Table, Tag, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { PRODUCT_STATUS_LABEL } from '../utils/labels';

export function ProductDetailPage({ productId }: { productId: string }) {
  const detail = useQuery<Record<string, unknown>>('product_detail', { product_id: productId });
  const bom = useQuery<{
    component_item_id: string;
    qty_per: number;
    uom: string;
    scrap_pct: number;
    available: number;
  }>('product_bom_list', { product_id: productId });
  const row = detail.rows[0];

  if (!row && detail.loading) return <Typography.Text>Carregando…</Typography.Text>;
  if (!row) return <Typography.Text type="danger">Produto não encontrado</Typography.Text>;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp('/produtos')}>
          Voltar
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {String(row.name)}
        </Typography.Title>
        <Tag>{PRODUCT_STATUS_LABEL[String(row.status)] ?? String(row.status)}</Tag>
      </Space>

      <Card>
        <Descriptions column={{ xs: 1, sm: 2 }} size="small">
          <Descriptions.Item label="Código">{String(row.code)}</Descriptions.Item>
          <Descriptions.Item label="Família">{String(row.family ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Acabamento">{String(row.finish ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Política de fabricação">{String(row.make_policy)}</Descriptions.Item>
          <Descriptions.Item label="Revisão BOM">
            <span style={tabularNums}>{String(row.bom_revision ?? '—')}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Preço de lista">
            <span style={tabularNums}>{formatMinor(Number(row.list_price_minor), String(row.currency ?? 'BRL'))}</span>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <Card title="Lista de materiais (BOM)">
        <Table
          rowKey="component_item_id"
          size="small"
          pagination={false}
          loading={bom.loading}
          dataSource={bom.rows as { id?: string; component_item_id: string }[]}
          columns={[
            { title: 'Componente', dataIndex: 'component_item_id', ellipsis: true },
            { title: 'Qtd/un', dataIndex: 'qty_per', render: (q) => <span style={tabularNums}>{q}</span> },
            { title: 'U.M.', dataIndex: 'uom', width: 56 },
            {
              title: 'Sucata %',
              dataIndex: 'scrap_pct',
              render: (p) => <span style={tabularNums}>{p}</span>,
            },
            {
              title: 'Disponível',
              dataIndex: 'available',
              render: (a) => <span style={tabularNums}>{a}</span>,
            },
          ]}
        />
      </Card>
    </Space>
  );
}