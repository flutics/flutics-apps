import { t } from '../i18n';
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
  tax_id: string | null;
  legal_name: string | null;
  trade_name: string | null;
  address_line: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
  pix_key: string | null;
};

export function SettingsPage() {
  const settings = useQuery<SettingsRow>('get_settings');
  const { run, busy } = useRun();
  useRefetchOnChange(settings);
  const row = settings.rows[0];

  const fallback = queryFallback(settings, t('Settings'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title={t('Settings')} />
      <div style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
      <Panel title={t('Issuing company')}>
      <Form
        layout="vertical"
        style={{ maxWidth: 520 }}
        initialValues={row}
        key={row?.legal_name ?? 'new'}
        onFinish={(values) => run('save_settings', { singleton: 'main', ...values }, t('Saved Settings'))}
      >
        <Form.Item name="legal_name" label={t('Legal name')}>
          <Input />
        </Form.Item>
        <Form.Item name="trade_name" label={t('Trade name')}>
          <Input />
        </Form.Item>
        <Form.Item name="tax_id_label" label={t('Document label')}>
          <Input placeholder="CNPJ" />
        </Form.Item>
        <Form.Item name="tax_id" label={t('Company document')}>
          <Input maxLength={32} placeholder="00.000.000/0001-00" />
        </Form.Item>
        <Form.Item name="country" label={t('Country')}>
          <Select
            options={[
              { value: 'BR', label: t('Brazil') },
              { value: 'US', label: t('United States') },
              { value: 'PT', label: 'Portugal' },
            ]}
          />
        </Form.Item>
        <Form.Item name="currency" label={t('Currency')}>
          <Input maxLength={3} />
        </Form.Item>
        <Form.Item name="locale" label="Locale">
          <Input />
        </Form.Item>
        <Form.Item name="timezone" label={t('Time zone')}>
          <Input />
        </Form.Item>
        <Form.Item name="address_line" label={t('Address')}>
          <Input maxLength={240} />
        </Form.Item>
        <Space.Compact block>
          <Form.Item name="city" label={t('City')} style={{ flex: 1 }}>
            <Input maxLength={80} placeholder={t('Used in Pix\'s BR Code')} />
          </Form.Item>
          <Form.Item name="state" label="UF" style={{ width: 110 }}>
            <Input maxLength={40} />
          </Form.Item>
          <Form.Item name="zip" label={t('Postal code')} style={{ width: 130 }}>
            <Input maxLength={16} />
          </Form.Item>
        </Space.Compact>
        <Form.Item name="phone" label={t('Phone')}>
          <Input maxLength={40} inputMode="tel" />
        </Form.Item>
        <Form.Item name="email" label="E-mail" rules={[{ type: 'email' }]}>
          <Input maxLength={320} inputMode="email" />
        </Form.Item>
        <Form.Item name="pix_key" label={t('Pix Key')} extra={t('CPF/CNPJ, email, telephone or random key. Generates copy and paste of invoices and booklets.')}>
          <Input maxLength={140} placeholder={t('financier@empresa.com.br')} />
        </Form.Item>
        <Space>
          <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
            {t('Save')}
          </Button>
        </Space>
      </Form>
      </Panel>
      <Panel title={t('Demo data')}>
        <SampleDataBar />
      </Panel>
      </div>
    </>
  );
}