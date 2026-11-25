import { theme } from 'antd';
import { ALERT_SEVERITY } from '../utils/labels';

const TONES: Record<string, 'danger' | 'warning'> = {
  shortage: 'danger',
  stockout: 'danger',
  low_stock: 'warning',
};

export function SeverityPill({ severity }: { severity: string }) {
  const { token } = theme.useToken();
  const label = ALERT_SEVERITY[severity] ?? severity;
  const tone = TONES[severity] ?? 'warning';
  const fg = tone === 'danger' ? token.colorError : token.colorWarning;
  const bg = tone === 'danger' ? token.colorErrorBg : token.colorWarningBg;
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
        border: `1px solid ${fg}33`,
      }}
    >
      {label}
    </span>
  );
}