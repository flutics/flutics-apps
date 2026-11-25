import { Button, Card, Descriptions, Space, Table, Tag, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { navigateApp, toast, useAction, useQuery } from '@flutics/sdk';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { QUOTE_STATUS_LABEL, formatDatePt } from '../utils/labels';

export function QuoteDetailPage({ quoteId }: { quoteId: string }) {
  const accept = useAction('accept_quote');
  const detail = useQuery<Record<string, unknown>>('quote_detail', { quote_id: quoteId });
  const lines = useQuery<{
    line_no: number;
    product_code: string;
    product_name: string;
    qty: number;
    unit_price_minor: number;
    line_total_minor: number;
  }>('quote_lines_list', { quote_id: quoteId });
  const row = detail.rows[0];

  if (!row && detail.loading) return <Typography.Text>Carregando…</Typography.Text>;
  if (!row) return <Typography.Text type="danger">Orçamento não encontrado</Typography.Text>;

  const currency = String(row.currency ?? 'BRL');

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp('/orcamentos')}>
          Voltar
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {String(row.number)}
        </Typography.Title>
        <Tag>{QUOTE_STATUS_LABEL[String(row.status)] ?? String(row.status)}</Tag>
        {['sent', 'accepted'].includes(String(row.status)) && (
          <Button
            type="primary"
            loading={accept.loading}
            onClick={async () => {
              await accept.run({ quote_id: quoteId });
              toast('Pedido rascunho criado a partir do orçamento');
              await detail.refetch();
              navigateApp('/');
            }}
          >
            Aceitar e gerar pedido
          </Button>
        )}
      </Space>

      <Card>
        <Descriptions column={{ xs: 1, sm: 2, md: 3 }} size="small">
          <Descriptions.Item label="Cliente">{String(row.account_name)}</Descriptions.Item>
          <Descriptions.Item label="Contato">{String(row.contact_name ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Validade">
            <span style={tabularNums}>{formatDatePt(row.valid_until as string)}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Subtotal">
            <span style={tabularNums}>{formatMinor(Number(row.subtotal_minor), currency)}</span>
          </Descriptions.Item>
          <Descriptions.Item label="Total">
            <span style={tabularNums}>{formatMinor(Number(row.total_minor), currency)}</span>
          </Descriptions.Item>
        </Descriptions>
        {row.notes != null && String(row.notes).length > 0 && (
          <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
            {String(row.notes)}
          </Typography.Paragraph>
        )}
      </Card>

      <Card title="Linhas do orçamento">
        <Table
          rowKey="line_no"
          size="small"
          pagination={false}
          loading={lines.loading}
          dataSource={lines.rows}
          columns={[
            { title: '#', dataIndex: 'line_no', width: 48, render: (n) => <span style={tabularNums}>{n}</span> },
            { title: 'Produto', render: (_, r) => `${r.product_code} · ${r.product_name}` },
            { title: 'Qtd', dataIndex: 'qty', render: (q) => <span style={tabularNums}>{q}</span> },
            {
              title: 'Unitário',
              dataIndex: 'unit_price_minor',
              render: (v) => <span style={tabularNums}>{formatMinor(v, currency)}</span>,
            },
            {
              title: 'Total',
              dataIndex: 'line_total_minor',
              render: (v) => <span style={tabularNums}>{formatMinor(v, currency)}</span>,
            },
          ]}
        />
      </Card>
    </Space>
  );
}