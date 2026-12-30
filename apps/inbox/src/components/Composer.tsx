import { useRef, useState } from 'react';
import { t } from '../i18n';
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
  // One reference per mode: a failed reply must not block saving an internal note.
  const refs = useRef({ reply: crypto.randomUUID(), note: crypto.randomUUID() });
  const note = mode === 'note' || !canReply;
  const body = text.trim();
  const tooLong = !note && new TextEncoder().encode(body).length > 1000;

  const send = async () => {
    if (!body || busy || tooLong || (!note && (!accountId || !recipientId))) return;
    const key = note ? 'note' : 'reply';
    const clientRef = refs.current[key];
    const ok = await runTask(
      note ? 'add_internal_note' : 'send_reply',
      () =>
        note
          ? action('add_internal_note', { conversation_id: conversationId, body, client_ref: clientRef })
          : sendReply({ conversationId, accountId: accountId!, recipientId: recipientId!, body, clientRef }),
      note ? t('Note saved') : t('Reply sent'),
    );
    if (ok) {
      setText('');
      refs.current[key] = crypto.randomUUID();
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
            { value: 'reply', label: t('Reply'), disabled: !canReply },
            { value: 'note', label: t('Internal note') },
          ]}
        />
        {tooLong && <span style={{ fontSize: 12, color: token.colorError }}>{t('Meta accepts up to 1000 bytes.')}</span>}
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <Dropdown
          disabled={note || !quick.length}
          trigger={['click']}
          menu={{
            items: quick.map((r) => ({ key: r.id, label: r.title })),
            onClick: ({ key }) => {
              const reply = quick.find((r) => r.id === key);
              if (reply) setText((prev) => (prev.trim() ? `${prev.trimEnd()}\n${reply.body}` : reply.body));
            },
          }}
        >
          <Button icon={<ThunderboltOutlined />} aria-label={t('Canned replies')} />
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
          placeholder={note ? t('Visible only to the team') : t('Write a reply (Ctrl Enter sends)')}
          aria-label={note ? t('Internal note') : t('Reply')}
          style={note ? { background: `${token.colorWarning}12` } : undefined}
        />
        <Button type="primary" icon={<SendOutlined />} aria-label={note ? t('Save note') : t('Send')} disabled={!body || tooLong || (!note && (!accountId || !recipientId))} loading={busy === 'send_reply' || busy === 'add_internal_note'} onClick={send} />
      </div>
    </div>
  );
}
