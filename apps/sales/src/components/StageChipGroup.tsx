import { Space, theme } from 'antd';
import { StageChip } from './StageChip';

/** Up to three distinct line stages for a pedido row (mockup-style). */
export function StageChipGroup({ stages }: { stages: string[] }) {
  const { token } = theme.useToken();
  const unique = [...new Set(stages.filter(Boolean))].slice(0, 4);
  if (!unique.length) {
    return <span style={{ color: token.colorTextTertiary }}>—</span>;
  }
  return (
    <Space size={4} wrap>
      {unique.map((s) => (
        <StageChip key={s} stage={s} />
      ))}
    </Space>
  );
}