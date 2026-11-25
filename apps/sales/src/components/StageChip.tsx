import { Tag, theme } from 'antd';
import { LINE_STAGE_LABEL } from '../utils/labels';

const PILL_LIGHT: Record<string, { bg: string; fg: string }> = {
  rascunho: { bg: '#F3F4F6', fg: '#6B7280' },
  pedido: { bg: '#E5E7EB', fg: '#374151' },
  pecas_reservadas: { bg: '#DBEAFE', fg: '#1D4ED8' },
  em_montagem: { bg: '#EDE9FE', fg: '#6D28D9' },
  em_estoque: { bg: '#CCFBF1', fg: '#0F766E' },
  em_expedicao: { bg: '#FFEDD5', fg: '#C2410C' },
  entregue: { bg: '#D1FAE5', fg: '#047857' },
};

const PILL_DARK: Record<string, { bg: string; fg: string }> = {
  rascunho: { bg: '#374151', fg: '#E5E7EB' },
  pedido: { bg: '#4B5563', fg: '#F3F4F6' },
  pecas_reservadas: { bg: '#1E3A8A', fg: '#BFDBFE' },
  em_montagem: { bg: '#4C1D95', fg: '#DDD6FE' },
  em_estoque: { bg: '#134E4A', fg: '#99F6E4' },
  em_expedicao: { bg: '#7C2D12', fg: '#FED7AA' },
  entregue: { bg: '#065F46', fg: '#A7F3D0' },
};

export function StageChip({ stage }: { stage: string | null | undefined }) {
  theme.useToken();
  const dark =
    typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') === 'dark';
  const PILL = dark ? PILL_DARK : PILL_LIGHT;
  const key = stage ?? 'rascunho';
  const label = LINE_STAGE_LABEL[key] ?? key;
  const colors = PILL[key] ?? PILL.rascunho;
  return (
    <Tag bordered={false} style={{ background: colors.bg, color: colors.fg, fontWeight: 500, margin: 0 }}>
      {label}
    </Tag>
  );
}