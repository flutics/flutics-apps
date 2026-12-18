import type { CSSProperties, ReactNode } from 'react';
import { theme } from 'antd';
import { tabularNums } from '../utils/formatMoney';

export type MetricItem = {
  label: string;
  value: ReactNode;
  emphasize?: 'warning' | 'danger' | 'success' | 'default';
};

const emphasizeColor = (token: ReturnType<typeof theme.useToken>['token'], e?: MetricItem['emphasize']) => {
  if (e === 'warning') return token.colorWarning;
  if (e === 'danger') return token.colorError;
  if (e === 'success') return token.colorSuccess;
  return token.colorText;
};

export function MetricStrip({ items }: { items: MetricItem[] }) {
  const { token } = theme.useToken();
  const cell: CSSProperties = {
    padding: `${token.paddingSM}px ${token.paddingMD}px`,
    border: `1px solid ${token.colorBorderSecondary}`,
    borderRadius: token.borderRadius,
    minWidth: 0,
  };
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(min(160px, 50%), 1fr))',
        gap: 10,
        marginBottom: 4,
      }}
    >
      {items.map((item) => (
        <div key={item.label} style={cell}>
          <div style={{ fontSize: 12, color: token.colorTextSecondary, marginBottom: 4 }}>{item.label}</div>
          <div
            style={{
              ...tabularNums,
              fontSize: 20,
              fontWeight: 600,
              color: emphasizeColor(token, item.emphasize),
              lineHeight: 1.2,
              overflowWrap: 'anywhere',
            }}
          >
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}