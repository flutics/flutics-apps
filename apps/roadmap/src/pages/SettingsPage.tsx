import { Button, Popconfirm, Select, theme } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import { EmptyState, Field, PageHeader, Panel, Pill, queryFallback } from '../flutics-ui';
import { useApp } from '../state/app';

export function SettingsPage() {
  const { token } = theme.useToken();
  const { boards, people, defaultId, edit, run, busy } = useApp();
  const fallback = queryFallback({ ...boards, loading: boards.loading && !boards.data }, 'Ajustes');
  if (fallback) return <>{fallback}</>;
  const memberNames = (ids: string[]) => people.rows.filter((p) => ids.includes(p.id)).map((p) => p.name).join(', ');

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Seus quadros, membros e preferências." />
      <div style={{ display: 'grid', gap: 16, maxWidth: 720 }}>
        <Panel title="Quadros" extra={<Button size="small" icon={<PlusOutlined />} onClick={() => edit({ kind: 'board' })}>Novo quadro</Button>} padded={false}>
          {!boards.rows.length && <EmptyState title="Nenhum quadro para você" description="Crie um quadro ou peça a um membro para adicionar você." />}
          {boards.rows.map((b, i) => (
            <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', borderTop: i ? `1px solid ${token.colorBorderSecondary}` : undefined }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{b.name}</span>
                  <Pill tone="neutral" dot={false}>{b.key_prefix}</Pill>
                  <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{b.issue_count} issues</span>
                </div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>{b.description ?? 'Sem descrição'}</div>
                <div style={{ fontSize: 12.5, color: token.colorTextSecondary, marginTop: 2 }}>Membros: {memberNames(b.members) || 'nenhum'}</div>
              </div>
              <Button type="text" icon={<EditOutlined />} onClick={() => edit({ kind: 'board', board: b })} aria-label={`Editar quadro ${b.name}`} />
              <Popconfirm
                title={`Excluir o quadro ${b.name}?`}
                description="Issues, sprints e comentários dele são excluídos junto."
                okText="Excluir"
                cancelText="Voltar"
                okButtonProps={{ danger: true }}
                onConfirm={() => run('delete_board', { id: b.id }, 'Quadro excluído.', b.id)}
              >
                <Button type="text" danger icon={<DeleteOutlined />} loading={busy === b.id} aria-label={`Excluir quadro ${b.name}`} />
              </Popconfirm>
            </div>
          ))}
        </Panel>
        {boards.rows.length > 0 && (
          <Panel title="Preferências">
            <Field label="Quadro padrão">
              <Select
                aria-label="Quadro padrão"
                placeholder="Selecione"
                value={boards.rows.some((b) => b.id === defaultId) ? defaultId : undefined}
                loading={busy === 'set_default_board'}
                onChange={(board_id) => void run('set_default_board', { board_id }, 'Quadro padrão salvo.')}
                options={boards.rows.map((b) => ({ value: b.id, label: b.name }))}
                style={{ width: '100%', maxWidth: 320 }}
              />
            </Field>
          </Panel>
        )}
      </div>
    </>
  );
}
