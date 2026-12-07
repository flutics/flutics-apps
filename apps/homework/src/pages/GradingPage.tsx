import { Button, Input, InputNumber, theme } from 'antd';
import { AudioOutlined, InboxOutlined } from '@ant-design/icons';
import { EmptyState, PageHeader, Panel, useBreakpoint } from '../flutics-ui';

export function GradingPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  return (
    <>
      <PageHeader title="Correção" subtitle="Ouça as respostas em áudio e atribua notas." />
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: mobile ? '1fr' : 'minmax(260px, 340px) 1fr', alignItems: 'start' }}>
        <Panel title="Para corrigir">
          <EmptyState icon={<InboxOutlined />} title="Nada para corrigir" description="Respostas enviadas pelos alunos entram na fila." />
        </Panel>
        <Panel title="Resposta">
          <div style={{ display: 'grid', placeItems: 'center', height: 72, borderRadius: 12, background: token.colorFillQuaternary, color: token.colorTextTertiary }}>
            <AudioOutlined style={{ fontSize: 22 }} />
          </div>
          <div style={{ display: 'grid', gap: 12, marginTop: 16, gridTemplateColumns: mobile ? '1fr' : '120px 1fr' }}>
            <InputNumber disabled min={0} max={10} placeholder="Nota" style={{ width: '100%' }} aria-label="Nota" />
            <Input.TextArea disabled rows={3} placeholder="Comentário para o aluno" aria-label="Comentário" />
          </div>
          <div style={{ marginTop: 16, display: 'flex', justifyContent: 'flex-end' }}>
            <Button type="primary" disabled>Salvar nota</Button>
          </div>
        </Panel>
      </div>
    </>
  );
}
