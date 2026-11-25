import { Tag } from 'antd';
import { LINE_STAGE_COLOR, LINE_STAGE_LABEL } from '../utils/labels';

export function StageChip({ stage }: { stage: string | null | undefined }) {
  const key = stage ?? 'rascunho';
  const label = LINE_STAGE_LABEL[key] ?? key;
  const color = LINE_STAGE_COLOR[key] ?? 'default';
  return <Tag color={color}>{label}</Tag>;
}