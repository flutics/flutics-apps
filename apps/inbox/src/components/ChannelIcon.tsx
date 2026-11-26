import { FacebookFilled, InstagramFilled, WhatsAppOutlined } from '@ant-design/icons';

const LABEL: Record<string, string> = { instagram: 'Instagram', facebook: 'Facebook', whatsapp: 'WhatsApp' };

// Brand colors identify the Meta channel at a glance; they are not theme tokens.
export function ChannelIcon({ kind }: { kind: string | null | undefined }) {
  if (!kind || !LABEL[kind]) return null;
  const props = { 'aria-label': LABEL[kind], title: LABEL[kind] };
  if (kind === 'instagram') return <InstagramFilled {...props} style={{ color: '#E1306C' }} />;
  if (kind === 'facebook') return <FacebookFilled {...props} style={{ color: '#1877F2' }} />;
  return <WhatsAppOutlined {...props} style={{ color: '#25D366' }} />;
}
