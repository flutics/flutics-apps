import { theme } from 'antd';
import { SITUATION } from '../utils/labels';

const TONES: Record<string, 'danger' | 'warning' | 'success'> = {
  shortage: 'danger',
  stockout: 'danger',
  below_min: 'warning',
  ok: 'success',
};

export function SituationTag({ situation }: { situation: string }) {
  const { token } = theme.useToken();
  const meta = SITUATION[situation] ?? { label: situation, color: 'default' };
  const tone = TONES[situation] ?? 'success';
  const bg =
    tone === 'danger'
      ? token.colorErrorBg
      : tone === 'warning'
        ? token.colorWarningBg
        : token.colorSuccessBg;
  const fg =
    tone === 'danger' ? token.colorError : tone === 'warning' ? token.colorWarning : token.colorSuccess;
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 10px',
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 500,
        background: bg,
        color: fg,
        border: `1px solid ${fg}22`,
      }}
    >
      {meta.label}
    </span>
  );
}