import { Button, Select, theme } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { useQuery } from '@flutics/sdk';
import type { BoardRow, PersonRow, SettingRow } from '../data/model';
import { Field, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { demo } from '../utils/demo';

function SettingField({ label, value, names }: { label: string; value: string | undefined; names: string[] }) {
  return (
    <Field label={label}>
      {/* keyed so the default applies once the settings query resolves */}
      <Select key={value} aria-label={label} defaultValue={value} placeholder="Selecione" options={names.map((n) => ({ value: n, label: n }))} style={{ width: '100%', maxWidth: 320 }} />
    </Field>
  );
}

export function SettingsPage() {
  const { token } = theme.useToken();
  const boards = useQuery<BoardRow>('list_boards', {});
  const people = useQuery<PersonRow>('list_people', {});
  const settings = useQuery<SettingRow>('get_settings', {});
  const fallback = queryFallback(boards, 'Ajustes') ?? queryFallback(people, 'Ajustes') ?? queryFallback(settings, 'Ajustes');
  if (fallback) return <>{fallback}</>;
  const setting = (name: string) => settings.rows.find((s) => s.name === name)?.value;

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Quadros e preferências do workspace." />
      <div style={{ display: 'grid', gap: 16, maxWidth: 720 }}>
        <Panel title="Quadros" extra={<Button size="small" icon={<PlusOutlined />} onClick={demo('Novo quadro')}>Novo quadro</Button>} padded={false}>
          {boards.rows.map((b, i) => (
            <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', borderTop: i ? `1px solid ${token.colorBorderSecondary}` : undefined }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{b.name}</span>
                  <Pill tone="neutral" dot={false}>{b.key_prefix}</Pill>
                  <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{b.issue_count} issues</span>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>{b.description ?? 'Sem descrição'}</div>
              </div>
              <Button type="text" icon={<EditOutlined />} onClick={demo('Editar quadro')} aria-label={`Editar quadro ${b.name}`} />
            </div>
          ))}
        </Panel>
        <Panel title="Preferências">
          <div style={{ display: 'grid', gap: 16 }}>
            <SettingField label="Quadro padrão" value={setting('default_board')} names={boards.rows.map((b) => b.name)} />
            <SettingField label="Responsável pela triagem" value={setting('triage_owner')} names={people.rows.map((p) => p.name)} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <Button type="primary" onClick={demo('Salvar preferências')}>Salvar preferências</Button>
          </div>
        </Panel>
      </div>
    </>
  );
}
