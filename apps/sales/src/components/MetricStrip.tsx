import type { CSSProperties, ReactNode } from 'react';
import { theme } from 'antd';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { tabularNums } from '../utils/formatMoney';

export type MetricItem = {
  label: string;
  value: ReactNode;
  emphasize?: 'warning' | 'danger' | 'success' | 'default';
  /** Full-width row on phone (e.g. monthly win KPI). */
  fullWidth?: boolean;
};

const emphasizeColor = (token: ReturnType<typeof theme.useToken>['token'], e?: MetricItem['emphasize']) => {
  if (e === 'warning') return token.colorWarning;
  if (e === 'danger') return token.colorError;
  if (e === 'success') return token.colorSuccess;
  return token.colorText;
};

export function MetricStrip({ items, compact }: { items: MetricItem[]; compact?: boolean }) {
  const { token } = theme.useToken();
  const phoneGrid = useBreakpoint(480);
  const minCell = compact ? 96 : 120;
  const cell: CSSProperties = {
    flex: `1 1 ${minCell}px`,
    minWidth: minCell,
    padding: `${token.paddingSM}px ${token.paddingMD}px`,
    borderRight: `1px solid ${token.colorBorderSecondary}`,
  };

  const valueStyle = (item: MetricItem): CSSProperties => ({
    ...tabularNums,
    fontSize: compact && phoneGrid ? 19 : 20,
    fontWeight: 600,
    color: emphasizeColor(token, item.emphasize),
    lineHeight: 1.2,
    whiteSpace: 'nowrap',
  });

  if (compact && phoneGrid) {
    return (
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          marginBottom: 4,
        }}
      >
        {items.map((item) =>
          item.fullWidth ? (
            <div
              key={item.label}
              style={{
                gridColumn: '1 / -1',
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 12px',
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: token.borderRadiusLG,
                background: token.colorBgContainer,
              }}
            >
              <span style={{ fontSize: 12, color: token.colorTextSecondary }}>{item.label}</span>
              <span style={valueStyle(item)}>{item.value}</span>
            </div>
          ) : (
            <div
              key={item.label}
              style={{
                padding: '10px 12px',
                border: `1px solid ${token.colorBorderSecondary}`,
                borderRadius: token.borderRadiusLG,
                background: token.colorBgContainer,
                minWidth: 0,
              }}
            >
              <div style={{ fontSize: 12, color: token.colorTextSecondary, marginBottom: 4 }}>{item.label}</div>
              <div style={valueStyle(item)}>{item.value}</div>
            </div>
          ),
        )}
      </div>
    );
  }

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
          <div style={valueStyle(item)}>{item.value}</div>
        </div>
      ))}
    </div>
  );
}