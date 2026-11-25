import { Tag } from 'antd';
import { RESERVATION_LABEL } from '../utils/labels';

const STYLE: Record<string, { bg: string; fg: string }> = {
  none: { bg: '#F3F4F6', fg: '#6B7280' },
  pending: { bg: '#F3F4F6', fg: '#6B7280' },
  partial: { bg: '#FEF3C7', fg: '#B45309' },
  full: { bg: '#D1FAE5', fg: '#047857' },
};

export function ReservationChip({ state }: { state: string }) {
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