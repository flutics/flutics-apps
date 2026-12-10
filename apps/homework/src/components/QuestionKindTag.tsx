import { AudioOutlined, CheckCircleOutlined, CheckSquareOutlined, FontSizeOutlined, AlignLeftOutlined } from '@ant-design/icons';
import type { QuestionKind } from '../data/model';
import { Pill } from '../flutics-ui';
import { QUESTION_KIND } from '../utils/labels';

const ICON: Record<QuestionKind, JSX.Element> = {
  text: <FontSizeOutlined />,
  long_text: <AlignLeftOutlined />,
  audio: <AudioOutlined />,
  single_choice: <CheckCircleOutlined />,
  multi_choice: <CheckSquareOutlined />,
};

export function QuestionKindTag({ kind }: { kind: QuestionKind }) {
  return (
    <Pill tone={kind === 'audio' ? 'primary' : 'neutral'} dot={false}>
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
        {ICON[kind]}
        {QUESTION_KIND[kind]}
      </span>
    </Pill>
  );
}
