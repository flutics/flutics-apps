import { Button, Form, InputNumber, Space, Switch, Typography } from 'antd';
import { useQuery } from '@flutics/sdk';
import { SampleDataBar } from '../components/SampleDataBar';
import { tabularNums } from '../utils/formatMoney';
import { PageHeader, Panel, queryFallback } from '../components/ui';
import { PaymentTermsPanel } from '../components/paymentTerms';
import { GateFields, type GateValues } from '../components/GateFields';
import { useRun } from '../flutics-ui';

type SettingsRow = {
  currency: string;
  locale: string;
  timezone: string;
  require_full_reservation: boolean;
  quote_validity_days: number;
} & GateValues;

export function SettingsPage() {
  const settings = useQuery<SettingsRow>('get_settings');
  const { run, busy } = useRun();
  const row = settings.rows[0];

  const saveSettings = async (vals: Partial<SettingsRow>) => {
    if (await run('save_settings', vals, 'Configurações salvas')) settings.refetch();
  };

  const fallback = queryFallback(settings, 'Ajustes');
  if (fallback) return fallback;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%', maxWidth: 640 }}>
      <PageHeader title="Ajustes" />

      <Panel title="Dados de demonstração">
        <SampleDataBar />
      </Panel>

      <Panel title="Liberação por pagamento">
        {row && (
          <Form
            layout="vertical"
            initialValues={row}
            onFinish={(v: GateValues) => saveSettings({ ...v, production_gate_pct: v.production_gate === 'percent' ? v.production_gate_pct : row.production_gate_pct })}
            key={`${row.production_gate}${row.production_gate_pct}${row.shipping_gate}`}
          >
            <GateFields />
            <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
              Salvar
            </Button>
          </Form>
        )}
      </Panel>

      <PaymentTermsPanel />

      <Panel title="Preferências">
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
            <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
              Salvar
            </Button>
          </Form>
        )}
        {!row && !settings.loading && (
          <Typography.Text type="secondary">
            Nenhuma configuração encontrada.
          </Typography.Text>
        )}
      </Panel>
    </Space>
  );
}