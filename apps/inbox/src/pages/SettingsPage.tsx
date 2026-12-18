import { Button, Form, Input, InputNumber, Space } from 'antd';
import { useQuery } from '@flutics/sdk';
import { PageHeader, Panel, queryFallback, useRefetchOnChange, useRun } from '../flutics-ui';
import type { InboxSettingsRow } from '../flutics-ui';

// Column defaults of inbox.settings, used until the singleton row exists.
const DEFAULTS = { first_response_sla_min: 120, warning_at_pct: 75, business_hours: null };

export function SettingsPage() {
  const settings = useQuery<InboxSettingsRow>('get_settings', {});
  useRefetchOnChange(settings);
  const { run, busy } = useRun();
  const fallback = queryFallback(settings, 'Ajustes');
  if (fallback) return fallback;
  const row = settings.rows[0] ?? DEFAULTS;

  return (
    <>
      <PageHeader title="Ajustes" subtitle="SLA da primeira resposta, horário comercial e atribuição automática." />
      <Form
        layout="vertical"
        initialValues={row}
        key={JSON.stringify(row)}
        style={{ maxWidth: 640 }}
        onFinish={(v: Partial<InboxSettingsRow>) =>
          run('save_settings', { first_response_sla_min: v.first_response_sla_min, warning_at_pct: v.warning_at_pct, business_hours: v.business_hours?.trim() ?? '' }, 'Ajustes salvos')
        }
      >
        <Panel title="Prazo de resposta" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', columnGap: 16 }}>
            <Form.Item label="Primeira resposta em até" name="first_response_sla_min" rules={[{ required: true }]} extra="Vale para as próximas conversas.">
              <Space.Compact block style={{ width: '100%' }}>
                <InputNumber min={1} max={10080} precision={0} style={{ width: '100%' }} />
                <Input style={{ width: 48, pointerEvents: 'none', textAlign: 'center' }} disabled tabIndex={-1} value="min" />
              </Space.Compact>
            </Form.Item>
            <Form.Item label="Alertar ao atingir" name="warning_at_pct" rules={[{ required: true }]}>
              <Space.Compact block style={{ width: '100%' }}>
                <InputNumber min={1} max={99} precision={0} style={{ width: '100%' }} />
                <Input style={{ width: 42, pointerEvents: 'none', textAlign: 'center' }} disabled tabIndex={-1} value="%" />
              </Space.Compact>
            </Form.Item>
          </div>
          <Form.Item label="Horário de atendimento (informativo)" name="business_hours" style={{ marginBottom: 0 }}>
            <Input maxLength={240} placeholder="Seg a sex, 8h às 18h" />
          </Form.Item>
        </Panel>
        <Button type="primary" htmlType="submit" loading={busy === 'save_settings'}>
          Salvar ajustes
        </Button>
      </Form>
    </>
  );
}
