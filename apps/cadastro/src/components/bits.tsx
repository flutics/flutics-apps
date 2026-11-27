import { theme } from 'antd';
import { Avatar, mono } from '../flutics-ui';

/** Candidate photo from an inline data URL, with an initials fallback. */
export function Foto({ src, name, size = 40 }: { src: string | null; name: string; size?: number }) {
  const { token } = theme.useToken();
  if (src) {
    return <img src={src} alt={name} width={size} height={size} style={{ borderRadius: size > 48 ? 14 : 10, objectFit: 'cover', border: `1px solid ${token.colorBorderSecondary}`, display: 'block', flexShrink: 0 }} />;
  }
  return <Avatar name={name} size={size} tone="neutral" />;
}

/** Candidate ballot number, in the ballot-box digit style. */
export function Numero({ value }: { value: string }) {
  const { token } = theme.useToken();
  return (
    <span style={{ fontFamily: mono, fontWeight: 700, fontSize: 15, letterSpacing: '0.08em', color: token.colorText, background: token.colorFillQuaternary, border: `1px solid ${token.colorBorderSecondary}`, borderRadius: 6, padding: '1px 8px' }}>
      {value}
    </span>
  );
}

/** Row count for a panel header. */
export function Count({ n, one, many }: { n: number; one: string; many: string }) {
  const { token } = theme.useToken();
  return <span style={{ fontSize: 12.5, color: token.colorTextSecondary }}>{n} {n === 1 ? one : many}</span>;
}
