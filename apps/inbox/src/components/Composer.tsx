import { useRef, useState } from 'react';
import { Button, Dropdown, Input, Segmented, theme } from 'antd';
import { SendOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { action } from '@flutics/sdk';
import { useRun } from '../flutics-ui';
import type { InboxCannedReplyRow } from '../flutics-ui';
import { sendReply } from '../utils/send';

/** Reply to the customer or leave an internal note. The text survives a failed send. */
export function Composer({
  conversationId,
  accountId,
  recipientId,
  canReply,
  quick,
}: {
  conversationId: string;
  accountId?: string | null;
  recipientId?: string | null;
  canReply: boolean;
  quick: InboxCannedReplyRow[];
}) {
  const { token } = theme.useToken();
  const { runTask, busy } = useRun();
  const [mode, setMode] = useState<'reply' | 'note'>('reply');
  const [text, setText] = useState('');
  // Same reference until the message goes through, so a retry cannot post twice.
  const ref = useRef(crypto.randomUUID());
  const note = mode === 'note' || !canReply;
  const body = text.trim();

  const send = async () => {
    if (!body || busy || (!note && (!accountId || !recipientId))) return;
    const clientRef = ref.current;
    const ok = await runTask(
      note ? 'add_internal_note' : 'send_reply',
      () =>
        note
          ? action('add_internal_note', { conversation_id: conversationId, body, client_ref: clientRef })
          : sendReply({ conversationId, accountId: accountId!, recipientId: recipientId!, body, clientRef }),
      note ? 'Nota salva' : 'Resposta enviada',
    );
    if (ok) {
      setText('');
      ref.current = crypto.randomUUID();
    }
  };

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Segmented
          size="small"
          value={note ? 'note' : 'reply'}
          onChange={(v) => setMode(v as 'reply' | 'note')}
          options={[
            { value: 'reply', label: 'Responder', disabled: !canReply },
            { value: 'note', label: 'Nota interna' },
          ]}
        />
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <Dropdown
          disabled={note || !quick.length}
          trigger={['click']}
          menu={{
            items: quick.map((r) => ({ key: r.id, label: r.title })),
            onClick: ({ key }) => {
              const reply = quick.find((r) => r.id === key);
              if (reply) setText((t) => (t.trim() ? `${t.trimEnd()}\n${reply.body}` : reply.body));
            },
          }}
        >
          <Button icon={<ThunderboltOutlined />} aria-label="Respostas prontas" />
        </Dropdown>
        <Input.TextArea
          autoSize={{ minRows: 1, maxRows: 6 }}
          maxLength={8000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onPressEnter={(e) => {
            if ((e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          placeholder={note ? 'Nota visível só para a equipe' : 'Escreva uma resposta (Ctrl Enter envia)'}
          aria-label={note ? 'Nota interna' : 'Resposta'}
          style={note ? { background: `${token.colorWarning}12` } : undefined}
        />
        <Button type="primary" icon={<SendOutlined />} aria-label={note ? 'Salvar nota' : 'Enviar'} disabled={!body || (!note && (!accountId || !recipientId))} loading={busy === 'send_reply' || busy === 'add_internal_note'} onClick={send} />
      </div>
    </div>
  );
}
