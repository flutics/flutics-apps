import { theme } from 'antd';

const PALETTE = ['#92400E', '#B45309', '#0F766E', '#2563EB', '#7C3AED', '#BE185D'];

function hashColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

function deriveInitials(label: string): string {
  const sku = label.match(/^([A-Za-z]{2,})-/);
  if (sku) return sku[1].slice(0, 2).toUpperCase();
  return label
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

export function EntityAvatar({ label, id, size = 36 }: { label: string; id: string; size?: number }) {
  const { token } = theme.useToken();
  const initials = deriveInitials(label);
  const bg = hashColor(id || label);
  return (
    <span
      aria-hidden
      style={{
        width: size,
        height: size,
        borderRadius: size > 32 ? 10 : token.borderRadiusSM,
        background: `${bg}22`,
        color: bg,
        display: 'inline-grid',
        placeItems: 'center',
        fontWeight: 700,
        fontSize: size > 32 ? 13 : 12,
        flexShrink: 0,
      }}
    >
      {initials || '?'}
    </span>
  );
}