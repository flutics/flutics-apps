import { Button, Input, theme } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { BoardRow, SettingRow } from '../data/model';
import { Field, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { demo } from '../utils/demo';

function SettingField({ label, value }: { label: string; value: string }) {
  return (
    <Field label={label}>
      <Input defaultValue={value} onBlur={demo('Salvar ajuste')} style={{ maxWidth: 320 }} />
    </Field>
  );
}

export function SettingsPage() {
  const { token } = theme.useToken();
  const boards = useQuery<BoardRow>('list_boards', {});
  const settings = useQuery<SettingRow>('get_settings', {});
  const fallback = queryFallback(boards, 'Ajustes');
  if (fallback) return <>{fallback}</>;
  const setting = (name: string) => settings.rows.find((s) => s.name === name)?.value ?? '';

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Boards e preferências do workspace." />
      <div style={{ display: 'grid', gap: 16, maxWidth: 720 }}>
        <Panel title="Boards" extra={<Button size="small" type="primary" icon={<PlusOutlined />} onClick={demo('Nova board')}>Nova board</Button>} padded={false}>
          {boards.rows.map((b) => (
            <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{b.name}</span>
                  <Pill tone="neutral" dot={false}>{b.key_prefix}</Pill>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>{b.description ?? 'Sem descrição'} · {b.issue_count} issues</div>
              </div>
              <Button size="small" type="text" icon={<EditOutlined />} onClick={demo('Editar board')} aria-label="Editar board" />
            </div>
          ))}
        </Panel>
        <Panel title="Preferências">
          <div style={{ display: 'grid', gap: 16 }}>
            <SettingField label="Board padrão" value={setting('default_board')} />
            <SettingField label="Responsável pela triagem" value={setting('triage_owner')} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <Button type="primary" onClick={demo('Salvar preferências')}>Salvar preferências</Button>
          </div>
        </Panel>
      </div>
    </>
  );
}
