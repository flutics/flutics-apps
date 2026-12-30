import { t } from '../i18n';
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
    if (await run('save_settings', vals, t('Saved Settings'))) settings.refetch();
  };

  const fallback = queryFallback(settings, t('Settings'));
  if (fallback) return fallback;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%', maxWidth: 640 }}>
      <PageHeader title={t('Settings')} />

      <Panel title={t('Demo data')}>
        <SampleDataBar />
      </Panel>

      <Panel title={t('Release by payment')}>
        {row && (
          <Form
            layout="vertical"
            initialValues={row}
            onFinish={(v: GateValues) => saveSettings({ ...v, production_gate_pct: v.production_gate === 'percent' ? v.production_gate_pct : row.production_gate_pct })}
            key={`${row.production_gate}${row.production_gate_pct}${row.shipping_gate}`}
          >
            <GateFields />
            <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
              {t('Save')}
            </Button>
          </Form>
        )}
      </Panel>

      <PaymentTermsPanel />

      <Panel title={t('Preferences')}>
        {row && (
          <Form
            layout="vertical"
            initialValues={row}
            onFinish={saveSettings}
            key={String(row.quote_validity_days)}
          >
            <Form.Item name="currency" label={t('Default currency')}>
              <Typography.Text>{row.currency}</Typography.Text>
            </Form.Item>
            <Form.Item name="locale" label="Locale">
              <Typography.Text>{row.locale}</Typography.Text>
            </Form.Item>
            <Form.Item name="timezone" label={t('Time zone')}>
              <Typography.Text>{row.timezone}</Typography.Text>
            </Form.Item>
            <Form.Item name="require_full_reservation" label={t('Require full reservation')} valuePropName="checked">
              <Switch />
            </Form.Item>
            <Form.Item name="quote_validity_days" label={t('Default quote validity (days)')}>
              <InputNumber min={1} max={365} style={tabularNums} />
            </Form.Item>
            <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
              {t('Save')}
            </Button>
          </Form>
        )}
        {!row && !settings.loading && (
          <Typography.Text type="secondary">
            {t('No settings found.')}
          </Typography.Text>
        )}
      </Panel>
    </Space>
  );
}