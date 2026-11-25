import { Button, Card, Descriptions, Space, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import { formatInstagram } from '../utils/labels';

export function ContactDetailPage({ contactId }: { contactId: string }) {
  const detail = useQuery<Record<string, unknown>>('contact_detail', { contact_id: contactId });
  const row = detail.rows[0];

  if (!row && detail.loading) return <Typography.Text>Carregando…</Typography.Text>;
  if (!row) return <Typography.Text type="danger">Contato não encontrado</Typography.Text>;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <Space wrap>
        <Button type="text" icon={<ArrowLeftOutlined />} onClick={() => navigateApp('/contatos')}>
          Voltar
        </Button>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {String(row.full_name)}
        </Typography.Title>
      </Space>

      <Card>
        <Descriptions column={{ xs: 1, sm: 2 }} size="small">
          <Descriptions.Item label="E-mail">{String(row.email ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Telefone">{String(row.phone ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="WhatsApp">{String(row.whatsapp ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Cargo">{String(row.job_title ?? '—')}</Descriptions.Item>
          <Descriptions.Item label="Instagram">{formatInstagram(row.instagram_handle as string)}</Descriptions.Item>
        </Descriptions>
      </Card>
    </Space>
  );
}