import { t } from '../i18n';
import { useState } from 'react';
import { Button, Form, Input } from 'antd';
import type { useQuery } from '@flutics/sdk';
import { EmptyState, Panel } from './ui';
import { useRun } from '../hooks/useRun';
import { locationCodeFromName } from '../utils/locationCode';

type LocationsQuery = ReturnType<typeof useQuery<{ id: string }>>;

export function FirstLocation({ locations }: { locations: LocationsQuery }) {
  const { run, busy } = useRun();
  const [name, setName] = useState('');
  const trimmed = name.trim();
  const saving = busy === 'save_location';

  const create = async () => {
    if (!trimmed || saving) return;
    // The random suffix keeps save_location (an upsert by code) from reusing an archived or existing location.
    const code = `${locationCodeFromName(trimmed).slice(0, 18)}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`;
    await run('save_location', { code, name: trimmed, kind: 'warehouse', reservable: true, sort: 1 }, { success: t('Location created'), refetch: [locations] });
  };

  return (
    <Panel>
      <EmptyState title={t('No location registered')} description={t('Register the first stock location to move items. Only administrators (ops-admin) can create locations.')} />
      <Form layout="vertical" style={{ maxWidth: 360, margin: '0 auto', padding: '0 24px 32px' }} onFinish={create}>
        <Form.Item label={t('Location name')} required style={{ marginBottom: 12 }}>
          <Input
            aria-label={t('Location name')}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            disabled={saving}
            onPressEnter={(e) => {
              e.preventDefault();
              void create();
            }}
          />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={saving} disabled={!trimmed} block>
          {t('Create location')}
        </Button>
      </Form>
    </Panel>
  );
}