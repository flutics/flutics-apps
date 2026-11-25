import { Tag } from 'antd';
import { SITUATION } from '../utils/labels';

export function SituationTag({ situation }: { situation: string }) {
  const meta = SITUATION[situation] ?? { label: situation, color: 'default' };
  return <Tag color={meta.color}>{meta.label}</Tag>;
}