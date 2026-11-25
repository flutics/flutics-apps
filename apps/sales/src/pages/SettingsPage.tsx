import { Button, Card, Form, InputNumber, Space, Switch, Typography, theme } from 'antd';
import { toast, useAction, useQuery } from '@flutics/sdk';
import { SampleDataBar } from '../components/SampleDataBar';
import { tabularNums } from '../utils/formatMoney';

type SettingsRow = {
  currency: string;
  locale: string;
  timezone: string;
  require_full_reservation: boolean;
  quote_validity_days: number;
};

export function SettingsPage() {
  const { token } = theme.useToken();
  const settings = useQuery<SettingsRow>('get_settings');
  const save = useAction('save_settings');
  const row = settings.rows[0];

  const saveSettings = async (vals: Partial<SettingsRow>) => {
    await save.run(vals);
    toast('Configurações salvas');
    settings.refetch();
  };

  return (
    <Space direction="vertical" size="large" style={{ width: '100%', maxWidth: 560 }}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        Ajustes
      </Typography.Title>

      <Card title="Dados de demonstração" size="small">
        <SampleDataBar onDone={() => settings.refetch()} />
      </Card>

      <Card title="Preferências" loading={settings.loading}>
        {row && (
          <Form
            layout="vertical"
            initialValues={row}
            onFinish={saveSettings}
            key={String(row.quote_validity_days)}
          >
            <Form.Item name="currency" label="Moeda padrão">
              <Typography.Text>{row.currency}</Typography.Text>
            </Form.Item>
            <Form.Item name="locale" label="Locale">
              <Typography.Text>{row.locale}</Typography.Text>
            </Form.Item>
            <Form.Item name="timezone" label="Fuso horário">
              <Typography.Text>{row.timezone}</Typography.Text>
            </Form.Item>
            <Form.Item name="require_full_reservation" label="Exigir reserva completa" valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="quote_validity_days" label="Validade padrão de orçamento (dias)">
              <InputNumber min={1} max={365} style={tabularNums} />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={save.loading}>
              Salvar
            </Button>
          </Form>
        )}
        {!row && !settings.loading && (
          <Typography.Text type="secondary">
            Nenhuma configuração encontrada. Use dados de exemplo em{' '}
            <span style={{ color: token.colorPrimary }}>Carregar dados de exemplo</span>.
          </Typography.Text>
        )}
      </Card>
    </Space>
  );
}