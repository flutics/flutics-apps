import { Button, Form, Input, InputNumber, Radio } from 'antd';
import { useQuery } from '@flutics/sdk';
import { PageHeader, Panel, queryFallback } from '../flutics-ui';
import type { InboxSettingsRow } from '../flutics-ui';

// Column defaults of inbox.settings, used until the singleton row exists.
const DEFAULTS: InboxSettingsRow = { first_response_sla_min: 120, warning_at_pct: 75, business_hours: null, notify_group: null, auto_assign: 'none' };

export function SettingsPage() {
  const settings = useQuery<InboxSettingsRow>('get_settings', {});
  const fallback = queryFallback(settings, 'Ajustes');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader title="Ajustes" />
      <Form layout="vertical" initialValues={settings.rows[0] ?? DEFAULTS} style={{ maxWidth: 640 }}>
        <Panel title="Prazo de resposta" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', columnGap: 16 }}>
            <Form.Item label="Primeira resposta em até" name="first_response_sla_min">
              <InputNumber min={1} addonAfter="min" style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item label="Alertar ao atingir" name="warning_at_pct">
              <InputNumber min={1} max={100} addonAfter="%" style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item label="Horário de atendimento" name="business_hours" style={{ marginBottom: 0 }}>
            <Input placeholder="Seg a sex, 8h às 18h" />
          </Form.Item>
        </Panel>
        <Panel title="Distribuição" style={{ marginBottom: 16 }}>
          <Form.Item label="Atribuição automática" name="auto_assign">
            <Radio.Group
              optionType="button"
              buttonStyle="solid"
              options={[
                { value: 'none', label: 'Nenhuma' },
                { value: 'round_robin', label: 'Rodízio' },
              ]}
            />
          </Form.Item>
          <Form.Item label="Grupo notificado" name="notify_group" style={{ marginBottom: 0 }}>
            <Input placeholder="Grupo que recebe alertas de prazo" />
          </Form.Item>
        </Panel>
        <Button type="primary" htmlType="submit">
          Salvar ajustes
        </Button>
      </Form>
    </>
  );
}
