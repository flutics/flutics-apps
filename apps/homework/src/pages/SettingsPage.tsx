import type { ReactNode } from 'react';
import { Button, Select, Switch, theme } from 'antd';
import { useUser } from '@flutics/sdk';
import { Avatar, PageHeader, Panel } from '../flutics-ui';
import { demo } from '../utils/demo';

function SettingRow({ label, hint, control }: { label: string; hint?: string; control: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '14px 0', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 550, fontSize: 14 }}>{label}</div>
        {hint && <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>{hint}</div>}
      </div>
      <div style={{ flexShrink: 0 }}>{control}</div>
    </div>
  );
}

export function SettingsPage() {
  const { token } = theme.useToken();
  const user = useUser();

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Preferências de correção e notificações." />
      <div style={{ display: 'grid', gap: 16, maxWidth: 680 }}>
        <Panel title="Professor">
          {user && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar name={user.name} size={44} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600 }}>{user.name}</div>
                <div style={{ fontSize: 13, color: token.colorTextSecondary }}>{user.email}</div>
              </div>
            </div>
          )}
        </Panel>

        <Panel title="Correção e notificações">
          <div style={{ marginTop: -4 }}>
            <SettingRow label="Avisar sobre novas entregas" hint="Receba um alerta quando um aluno entregar uma avaliação." control={<Switch defaultChecked onChange={demo('Salvar ajuste')} aria-label="Avisar sobre novas entregas" />} />
            <SettingRow label="Liberar notas ao concluir a correção" hint="Publica as notas automaticamente quando todas as entregas forem corrigidas." control={<Switch onChange={demo('Salvar ajuste')} aria-label="Liberar notas ao concluir a correção" />} />
            <SettingRow label="Lembrete de prazo aos alunos" hint="Envia um lembrete um dia antes da entrega." control={<Switch defaultChecked onChange={demo('Salvar ajuste')} aria-label="Lembrete de prazo" />} />
            <SettingRow
              label="Tempo padrão de áudio"
              hint="Limite sugerido ao criar uma questão de áudio."
              control={<Select defaultValue={60} style={{ width: 130 }} onChange={demo('Salvar ajuste')} options={[{ value: 30, label: '30 segundos' }, { value: 60, label: '1 minuto' }, { value: 120, label: '2 minutos' }]} aria-label="Tempo padrão de áudio" />}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 16 }}>
            <Button type="primary" onClick={demo('Salvar ajustes')}>Salvar ajustes</Button>
          </div>
        </Panel>
      </div>
    </>
  );
}
