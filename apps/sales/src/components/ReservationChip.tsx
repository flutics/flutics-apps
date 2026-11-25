import { Tag, theme } from 'antd';
import { RESERVATION_LABEL } from '../utils/labels';

const STYLE_LIGHT: Record<string, { bg: string; fg: string }> = {
  none: { bg: '#F3F4F6', fg: '#6B7280' },
  pending: { bg: '#F3F4F6', fg: '#6B7280' },
  partial: { bg: '#FEF3C7', fg: '#B45309' },
  full: { bg: '#D1FAE5', fg: '#047857' },
};

const STYLE_DARK: Record<string, { bg: string; fg: string }> = {
  none: { bg: '#374151', fg: '#D1D5DB' },
  pending: { bg: '#374151', fg: '#D1D5DB' },
  partial: { bg: '#78350F', fg: '#FDE68A' },
  full: { bg: '#064E3B', fg: '#A7F3D0' },
};

export function ReservationChip({ state }: { state: string }) {
  theme.useToken();
  const dark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
  const STYLE = dark ? STYLE_DARK : STYLE_LIGHT;
  const label = RESERVATION_LABEL[state] ?? state;
  const colors = STYLE[state] ?? STYLE.pending;
  return (
    <Tag
      bordered={false}
      style={{
        background: colors.bg,
        color: colors.fg,
        fontWeight: 500,
        margin: 0,
      }}
    >
      {label}
    </Tag>
  );
}