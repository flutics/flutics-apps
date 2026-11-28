import { Button, Form, Input, Select, Space } from 'antd';
import { queryFallback, useRefetchOnChange, useRun } from '../flutics-ui';
import { SampleDataBar } from '../components/SampleDataBar';
import { useQuery } from '@flutics/sdk';
import { PageHeader, Panel } from '../components/ui';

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
  const { run, busy } = useRun();
  useRefetchOnChange(settings);
  const row = settings.rows[0];

  const fallback = queryFallback(settings, 'Ajustes');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title="Ajustes" />
      <div style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
      <Panel title="Empresa emissora">
      <Form
        layout="vertical"
        style={{ maxWidth: 520 }}
        initialValues={row}
        key={row?.legal_name ?? 'new'}
        onFinish={(values) => run('save_settings', { singleton: 'main', ...values }, 'Configurações salvas')}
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
          <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
            Salvar
          </Button>
        </Space>
      </Form>
      </Panel>
      <Panel title="Dados de demonstração">
        <SampleDataBar />
      </Panel>
      </div>
    </>
  );
}