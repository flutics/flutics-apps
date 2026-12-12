import { PaperClipOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import { attachmentLabel, safeAttachmentUrl, type MessageAttachment } from '../utils/attachments';

/** Inbound Meta attachments; files open in a new tab, images preview inline. */
export function MessageAttachments({ items }: { items: MessageAttachment[] }) {
  const { token } = theme.useToken();
  if (!items.length) return null;
  return (
    <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
      {items.map((a, i) => {
        const url = safeAttachmentUrl(a.url);
        const key = `${a.kind}-${a.url}-${i}`;
        if (a.kind === 'image' && url) {
          return (
            <a key={key} href={url} target="_blank" rel="noopener noreferrer" style={{ display: 'block' }}>
              <img
                src={url}
                alt={a.name || 'Imagem recebida'}
                loading="lazy"
                referrerPolicy="no-referrer"
                style={{ display: 'block', maxWidth: 260, maxHeight: 260, width: 'auto', height: 'auto', borderRadius: 8, background: token.colorFillTertiary }}
              />
            </a>
          );
        }
        const label = a.name || attachmentLabel(a.kind);
        const style = { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: token.colorLink } as const;
        return url ? (
          <a key={key} href={url} target="_blank" rel="noopener noreferrer" style={style}>
            <PaperClipOutlined /> {label}
          </a>
        ) : (
          <span key={key} style={{ ...style, color: token.colorTextSecondary }}>
            <PaperClipOutlined /> {label}
          </span>
        );
      })}
    </div>
  );
}
