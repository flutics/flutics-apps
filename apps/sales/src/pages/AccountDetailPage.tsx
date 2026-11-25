import { Button, Card, Descriptions, Space, Tag, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import { ACCOUNT_STATUS_LABEL, SEGMENT_LABEL } from '../utils/labels';

export function AccountDetailPage({ accountId }: { accountId: string }) {
  const detail = useQuery<Record<string, unknown>>('account_detail', { account_id: accountId });
  const row = detail.rows[0];

  if (!row && detail.loading) return <Typography.Text>Carregando…</Typography.Text>;
  if (!row) return <Typography.Text type="danger">Empresa não encontrada</Typography.Text>;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp('/empresas')}>
          Voltar
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {String(row.trade_name ?? row.legal_name)}
        </Typography.Title>
        <Tag>{ACCOUNT_STATUS_LABEL[String(row.status)] ?? String(row.status)}</Tag>
      </Space>

      <Card>
        <Descriptions column={{ xs: 1, sm: 2 }} size="small">
          <Descriptions.Item label="Razão social">{String(row.legal_name)}</Descriptions.Item>
          <Descriptions.Item label="Nome fantasia">{String(row.trade_name ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Segmento">{SEGMENT_LABEL[String(row.segment)] ?? String(row.segment)}</Descriptions.Item>
          <Descriptions.Item label="Documento">
            {row.tax_id ? `${row.tax_id_type}: ${row.tax_id}` : '—'}
          </Descriptions.Item>
          <Descriptions.Item label="Condições de pagamento">{String(row.payment_terms ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Moeda">{String(row.currency ?? 'BRL')}</Descriptions.Item>
        </Descriptions>
        {row.notes != null && String(row.notes).length > 0 && (
          <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>
            {String(row.notes)}
          </Typography.Paragraph>
        )}
      </Card>
    </Space>
  );
}