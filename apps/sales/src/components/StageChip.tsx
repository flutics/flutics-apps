import { Tag } from 'antd';
import { LINE_STAGE_LABEL } from '../utils/labels';

const PILL: Record<string, { bg: string; fg: string }> = {
  rascunho: { bg: '#F3F4F6', fg: '#6B7280' },
  pedido: { bg: '#E5E7EB', fg: '#374151' },
  pecas_reservadas: { bg: '#DBEAFE', fg: '#1D4ED8' },
  em_montagem: { bg: '#EDE9FE', fg: '#6D28D9' },
  em_estoque: { bg: '#CCFBF1', fg: '#0F766E' },
  em_expedicao: { bg: '#FFEDD5', fg: '#C2410C' },
  entregue: { bg: '#D1FAE5', fg: '#047857' },
};

export function StageChip({ stage }: { stage: string | null | undefined }) {
  const key = stage ?? 'rascunho';
  const label = LINE_STAGE_LABEL[key] ?? key;
  const colors = PILL[key] ?? PILL.rascunho;
  return (
    <Tag bordered={false} style={{ background: colors.bg, color: colors.fg, fontWeight: 500, margin: 0 }}>
      {label}
    </Tag>
  );
}