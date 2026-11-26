import { useState } from 'react';
import { Button, Drawer, Input, Select, Skeleton, Tag, theme } from 'antd';
import { ClockCircleOutlined, IdcardOutlined, MessageOutlined, SendOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { EmptyState, Field, PageHeader, Panel, Pill, useBreakpoint } from '../flutics-ui';

// Queue filters and channels follow inbox.conversations (assignee, first_unanswered_at, channel kind).
const FILTERS = ['Todas', 'Sem resposta', 'Minhas', 'Não atribuídas'];
const CHANNELS = [
  { value: 'instagram', label: 'Instagram' },
  { value: 'facebook', label: 'Facebook' },
  { value: 'whatsapp', label: 'WhatsApp' },
];
const PANE_HEIGHT = 600;

function Queue() {
  const { token } = theme.useToken();
  const [filter, setFilter] = useState('Todas');
  return (
    <Panel padded={false} style={{ minHeight: PANE_HEIGHT }}>
      <div style={{ padding: 14, borderBottom: `1px solid ${token.colorBorderSecondary}`, display: 'grid', gap: 10 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {FILTERS.map((f) => (
            <Tag.CheckableTag key={f} checked={filter === f} onChange={() => setFilter(f)} style={{ margin: 0, padding: '2px 10px', borderRadius: 99, fontSize: 13 }}>
              {f}
            </Tag.CheckableTag>
          ))}
        </div>
        <Select allowClear placeholder="Canal: todos" options={CHANNELS} aria-label="Canal" />
      </div>
      <EmptyState icon={<MessageOutlined />} title="Nenhuma conversa" description="DMs e comentários dos canais conectados aparecem aqui." />
    </Panel>
  );
}

function ContactDetails() {
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Field label="Contato em Vendas">—</Field>
      <Field label="Empresa">—</Field>
      <Field label="Oportunidade">—</Field>
      <Field label="Responsável">—</Field>
      <Field label="Etiquetas">—</Field>
      <div style={{ display: 'grid', gap: 8 }}>
        <Button block>Criar contato em Vendas</Button>
        <Button block>Criar oportunidade</Button>
      </div>
    </div>
  );
}

function Thread({ onContact, mobile }: { onContact?: () => void; mobile: boolean }) {
  const { token } = theme.useToken();
  const bar = { padding: '10px 18px', borderBottom: `1px solid ${token.colorBorderSecondary}` };
  return (
    <Panel padded={false}>
      <div style={{ ...bar, display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Skeleton avatar={{ size: 36 }} title={{ width: 160, style: { margin: '2px 0 0' } }} paragraph={{ rows: 1, width: 100, style: { marginTop: 10 } }} />
        </div>
        {onContact && (
          <Button icon={<IdcardOutlined />} onClick={onContact}>
            Contato
          </Button>
        )}
      </div>
      <div style={{ ...bar, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 12.5, color: token.colorTextSecondary }}>
        <Pill tone="neutral">SLA —</Pill>
        <ClockCircleOutlined />
        Janela de resposta de 24 h: —
      </div>
      <div style={{ minHeight: mobile ? 360 : PANE_HEIGHT - 196, display: 'grid', placeItems: 'center' }}>
        <EmptyState title="Nenhuma mensagem" description="O histórico da conversa e as notas internas aparecem aqui." />
      </div>
      <div
        style={{
          display: 'flex',
          gap: 8,
          padding: 12,
          borderTop: `1px solid ${token.colorBorderSecondary}`,
          background: token.colorBgContainer,
          borderRadius: '0 0 14px 14px',
          // Phone: reply box stays above the tab bar while the thread scrolls.
          ...(mobile ? { position: 'sticky' as const, bottom: 'calc(58px + env(safe-area-inset-bottom))' } : null),
        }}
      >
        <Button icon={<ThunderboltOutlined />} aria-label="Respostas prontas" disabled />
        <Input.TextArea autoSize={{ minRows: 1, maxRows: 4 }} placeholder="Escreva uma resposta" aria-label="Resposta" disabled />
        <Button type="primary" icon={<SendOutlined />} aria-label="Enviar" disabled />
      </div>
    </Panel>
  );
}

export function ConversationsPage({ conversationId }: { conversationId?: string }) {
  const mobile = useBreakpoint(767);
  const wide = !useBreakpoint(1199);
  const [contactOpen, setContactOpen] = useState(false);
  const sheet = (
    <Drawer
      title="Contato"
      open={contactOpen}
      onClose={() => setContactOpen(false)}
      placement={mobile ? 'bottom' : 'right'}
      height="auto"
      width={320}
      styles={mobile ? { content: { borderRadius: '16px 16px 0 0' } } : undefined}
    >
      <ContactDetails />
    </Drawer>
  );

  if (mobile) {
    return conversationId ? (
      <>
        <PageHeader title="Conversa" back={{ to: '/', label: 'Conversas' }} />
        <Thread mobile onContact={() => setContactOpen(true)} />
        {sheet}
      </>
    ) : (
      <>
        <PageHeader title="Conversas" />
        <Queue />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Conversas" />
      <div style={{ display: 'grid', gridTemplateColumns: wide ? '320px minmax(0, 1fr) 280px' : '320px minmax(0, 1fr)', gap: 16, alignItems: 'start' }}>
        <Queue />
        {conversationId ? (
          <Thread mobile={false} onContact={wide ? undefined : () => setContactOpen(true)} />
        ) : (
          <Panel style={{ minHeight: PANE_HEIGHT, display: 'grid', placeItems: 'center' }}>
            <EmptyState icon={<MessageOutlined />} title="Selecione uma conversa" description="Escolha uma conversa na fila para ler e responder." />
          </Panel>
        )}
        {wide && (
          <Panel title="Contato" style={{ minHeight: PANE_HEIGHT }}>
            {conversationId ? <ContactDetails /> : <EmptyState title="Sem contato selecionado" />}
          </Panel>
        )}
      </div>
      {sheet}
    </>
  );
}
