import { Button, Form, Input, InputNumber } from 'antd';
import { t } from '../i18n';
import { useQuery } from '@flutics/sdk';
import { PageHeader, Panel, queryFallback, useRefetchOnChange, useRun } from '../flutics-ui';
import type { InboxSettingsRow } from '../flutics-ui';

// Column defaults of inbox.settings, used until the singleton row exists.
const DEFAULTS = { first_response_sla_min: 120, warning_at_pct: 75, business_hours: null };

export function SettingsPage() {
  const settings = useQuery<InboxSettingsRow>('get_settings', {});
  useRefetchOnChange(settings);
  const { run, busy } = useRun();
  const fallback = queryFallback(settings, t('Settings'));
  if (fallback) return fallback;
  const row = settings.rows[0] ?? DEFAULTS;

  return (
    <>
      <PageHeader title={t('Settings')} subtitle={t('First-response SLA, business hours, and automatic assignment.')} />
      <Form
        layout="vertical"
        initialValues={row}
        key={JSON.stringify(row)}
        style={{ maxWidth: 640 }}
        onFinish={(v: Partial<InboxSettingsRow>) =>
          run('save_settings', { first_response_sla_min: v.first_response_sla_min, warning_at_pct: v.warning_at_pct, business_hours: v.business_hours?.trim() ?? '' }, t('Settings saved'))
        }
      >
        <Panel title={t('Response time')} style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', columnGap: 16 }}>
            <Form.Item label={t('First response within')} name="first_response_sla_min" rules={[{ required: true }]} extra={t('Applies to upcoming conversations.')}>
              <InputNumber min={1} max={10080} precision={0} suffix="min" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label={t('Warn at')} name="warning_at_pct" rules={[{ required: true }]}>
              <InputNumber min={1} max={99} precision={0} suffix="%" style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item label={t('Business hours (informational)')} name="business_hours" style={{ marginBottom: 0 }}>
            <Input maxLength={240} placeholder={t('Mon to Fri, 8am to 6pm')} />
          </Form.Item>
        </Panel>
        <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
          {t('Save settings')}
        </Button>
      </Form>
    </>
  );
}
