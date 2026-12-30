import type { ReactNode } from 'react';
import { theme } from 'antd';
import { RightOutlined } from '@ant-design/icons';

export type MobileMoreNavItem = { key: string; label: string; icon: ReactNode };

export function MobileMoreNavGroups({
  groups,
  primaryKeys,
  current,
  onPick,
}: {
  groups: { title: string; items: MobileMoreNavItem[] }[];
  primaryKeys: string[];
  current: string;
  onPick: (key: string) => void;
}) {
  const { token } = theme.useToken();
  const primary = new Set(primaryKeys);
  const sections = groups
    .map((g) => ({ ...g, items: g.items.filter((it) => !primary.has(it.key)) }))
    .filter((g) => g.items.length);

  return (
    <>
      {sections.map((g) => (
        <div key={g.title} style={{ marginBottom: 8 }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: token.colorTextTertiary,
              padding: '8px 10px 4px',
            }}
          >
            {g.title}
          </div>
          {g.items.map((it) => (
            <button
              key={it.key}
              type="button"
              onClick={() => onPick(it.key)}
              className="inv-rowcard"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                width: '100%',
                padding: '14px 12px',
                border: 0,
                borderRadius: 12,
                background: current === it.key ? `${token.colorPrimary}14` : 'none',
                color: token.colorText,
                font: 'inherit',
                fontSize: 15,
                fontWeight: 500,
                cursor: 'pointer',
                textAlign: 'left',
              }}
            >
              <span style={{ fontSize: 18, color: token.colorPrimary }}>{it.icon}</span>
              <span style={{ flex: 1 }}>{it.label}</span>
              <RightOutlined style={{ fontSize: 12, color: token.colorTextTertiary }} />
            </button>
          ))}
        </div>
      ))}
    </>
  );
}