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

export function MetricStrip({ items, compact }: { items: MetricItem[]; compact?: boolean }) {
  const { token } = theme.useToken();
  const minCell = compact ? 96 : 120;
  const cell: CSSProperties = {
    flex: `1 1 ${minCell}px`,
    minWidth: minCell,
    padding: `${token.paddingSM}px ${token.paddingMD}px`,
    borderRight: `1px solid ${token.colorBorderSecondary}`,
  };
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        background: token.colorBgContainer,
        overflow: 'hidden',
      }}
    >
      {items.map((item, i) => (
        <div key={item.label} style={{ ...cell, borderRight: i === items.length - 1 ? 'none' : cell.borderRight }}>
          <div style={{ fontSize: 12, color: token.colorTextSecondary, marginBottom: 4 }}>{item.label}</div>
          <div
            style={{
              ...tabularNums,
              fontSize: 20,
              fontWeight: 600,
              color: emphasizeColor(token, item.emphasize),
              lineHeight: 1.2,
            }}
          >
            {item.value}
          </div>
        </div>
      ))}
    </div>
  );
}