import { theme } from 'antd';

export type SegmentTab = { key: string; label: string };

export function ListSegmentTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: SegmentTab[];
  active: string;
  onChange: (key: string) => void;
}) {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', gap: token.marginLG, flexWrap: 'wrap', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
      {tabs.map((t) => {
        const on = t.key === active;
        return (
          <button
            key={t.key}
            type="button"
            onClick={() => onChange(t.key)}
            style={{
              border: 'none',
              background: 'transparent',
              padding: `0 0 ${token.paddingXS}px`,
              marginBottom: -1,
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: on ? 600 : 500,
              color: on ? token.colorPrimary : token.colorTextSecondary,
              borderBottom: on ? `2px solid ${token.colorPrimary}` : '2px solid transparent',
            }}
          >
            {t.label}
          </button>
        );
      })}
    </div>
  );
}