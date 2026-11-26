import { Button, Input, Segmented, Skeleton, theme } from 'antd';
import { MessageOutlined, SendOutlined } from '@ant-design/icons';
import { EmptyState, Field, PageHeader, Panel, useBreakpoint } from '../flutics-ui';

function ConversationList() {
  return (
    <Panel title={<Segmented size="small" options={['Abertas', 'Minhas', 'Resolvidas']} />} style={{ minHeight: 560 }}>
      <EmptyState icon={<MessageOutlined />} title="Nenhuma conversa" description="Mensagens dos canais conectados aparecem aqui." />
    </Panel>
  );
}

function Thread() {
  const { token } = theme.useToken();
  return (
    <Panel padded={false}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
        <Skeleton avatar={{ size: 36 }} title={{ width: 160, style: { margin: '2px 0 0' } }} paragraph={{ rows: 1, width: 100, style: { marginTop: 10 } }} />
      </div>
      <div style={{ minHeight: 410, display: 'grid', placeItems: 'center' }}>
        <EmptyState title="Nenhuma mensagem" description="O histórico da conversa aparece aqui." />
      </div>
      <div style={{ display: 'flex', gap: 8, padding: 12, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
        <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} placeholder="Escreva uma resposta" aria-label="Resposta" disabled />
        <Button type="primary" icon={<SendOutlined />} aria-label="Enviar" disabled />
      </div>
    </Panel>
  );
}

// Context pane: contact plus the linked sales opportunity (sales.opportunities.inbox_conversation_id).
function Context() {
  return (
    <Panel title="Contexto" style={{ minHeight: 560 }}>
      <div style={{ display: 'grid', gap: 16 }}>
        <Field label="Contato">—</Field>
        <Field label="Empresa">—</Field>
        <Field label="Canal">—</Field>
        <Field label="Oportunidade">—</Field>
      </div>
    </Panel>
  );
}

export function ConversationsPage({ conversationId }: { conversationId?: string }) {
  const mobile = useBreakpoint(767);
  const wide = !useBreakpoint(1199);

  if (mobile) {
    return conversationId ? (
      <>
        <PageHeader title="Conversa" back={{ to: '/', label: 'Conversas' }} />
        <Thread />
      </>
    ) : (
      <>
        <PageHeader title="Conversas" />
        <ConversationList />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Conversas" />
      <div style={{ display: 'grid', gridTemplateColumns: wide && conversationId ? '340px 1fr 260px' : '340px 1fr', gap: 16, alignItems: 'start' }}>
        <ConversationList />
        {conversationId ? (
          <Thread />
        ) : (
          <Panel style={{ minHeight: 560, display: 'grid', placeItems: 'center' }}>
            <EmptyState icon={<MessageOutlined />} title="Selecione uma conversa" description="Escolha uma conversa à esquerda para ler e responder." />
          </Panel>
        )}
        {wide && conversationId && <Context />}
      </div>
    </>
  );
}
