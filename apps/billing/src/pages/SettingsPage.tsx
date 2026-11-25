import { Button, Form, Input, Select, Space } from 'antd';
import { useAction, useQuery, toast } from '@flutics/sdk';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';

type SettingsRow = {
  currency: string;
  locale: string;
  timezone: string;
  country: string;
  tax_id_label: string;
  legal_name: string | null;
  trade_name: string | null;
};

export function SettingsPage() {
  const settings = useQuery<SettingsRow>('get_settings');
  const save = useAction('save_settings');
  const row = settings.rows[0];

  if (settings.loading && !row) return <PageSkeleton rows={4} />;

  return (
    <>
      <PageHeader title="Ajustes" />
      <Form
        layout="vertical"
        style={{ maxWidth: 520 }}
        initialValues={row}
        key={row?.legal_name ?? 'new'}
        onFinish={async (values) => {
          await save.run({ singleton: 'main', ...values });
          toast('Configurações salvas');
          settings.refetch();
        }}
      >
        <Form.Item name="legal_name" label="Razão social">
          <Input />
        </Form.Item>
        <Form.Item name="trade_name" label="Nome fantasia">
          <Input />
        </Form.Item>
        <Form.Item name="tax_id_label" label="Rótulo do documento">
          <Input />
        </Form.Item>
        <Form.Item name="country" label="País">
          <Select
            options={[
              { value: 'BR', label: 'Brasil' },
              { value: 'US', label: 'Estados Unidos' },
              { value: 'PT', label: 'Portugal' },
            ]}
          />
        </Form.Item>
        <Form.Item name="currency" label="Moeda">
          <Input maxLength={3} />
        </Form.Item>
        <Form.Item name="locale" label="Locale">
          <Input />
        </Form.Item>
        <Form.Item name="timezone" label="Fuso horário">
          <Input />
        </Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={save.loading}>
            Salvar
          </Button>
        </Space>
      </Form>
    </>
  );
}