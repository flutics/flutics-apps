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
    await run(
      'save_location',
      { code: locationCodeFromName(trimmed), name: trimmed, kind: 'warehouse', reservable: true, sort: 1 },
      { success: 'Local criado', refetch: [locations] },
    );
  };

  return (
    <Panel>
      <EmptyState title="Nenhum local cadastrado" description="Cadastre o primeiro local de estoque para movimentar itens." />
      <Form layout="vertical" style={{ maxWidth: 360, margin: '0 auto', padding: '0 24px 32px' }} onFinish={create}>
        <Form.Item label="Nome do local" required style={{ marginBottom: 12 }}>
          <Input
            aria-label="Nome do local"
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
          Criar local
        </Button>
      </Form>
    </Panel>
  );
}