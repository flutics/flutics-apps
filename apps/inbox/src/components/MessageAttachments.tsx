import { PaperClipOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import { attachmentLabel, safeAttachmentUrl, type MessageAttachment } from '../utils/attachments';

/**
 * Inbound Meta attachments. They are links, not inline images: the app iframe's CSP only
 * allows same-origin images, so an external Meta CDN URL would render as a broken image.
 */
export function MessageAttachments({ items }: { items: MessageAttachment[] }) {
  const { token } = theme.useToken();
  if (!items.length) return null;
  return (
    <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
      {items.map((a, i) => {
        const url = safeAttachmentUrl(a.url);
        const label = a.name || attachmentLabel(a.kind);
        const style = { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: token.colorLink } as const;
        return url ? (
          <a key={`${a.kind}-${a.url}-${i}`} href={url} target="_blank" rel="noopener noreferrer" style={style}>
            <PaperClipOutlined /> {label}
          </a>
        ) : (
          <span key={`${a.kind}-${i}`} style={{ ...style, color: token.colorTextSecondary }}>
            <PaperClipOutlined /> {label}
          </span>
        );
      })}
    </div>
  );
}
