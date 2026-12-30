import type { CSSProperties, ReactNode } from 'react';
import { t } from '../i18n';
import { SearchOutlined } from '@ant-design/icons';
import { theme } from 'antd';

/** Desktop header search affordance (opens a modal palette in app shells). */
export function SearchTrigger({
  label,
  shortcut = '/',
  onOpen,
  className = 'inv-searchbtn',
}: {
  label: string;
  shortcut?: string;
  onOpen: () => void;
  className?: string;
}) {
  const { token } = theme.useToken();
  return (
    <button
      type="button"
      onClick={onOpen}
      className={className}
      aria-label={t('Search (shortcut {{key}})', { key: shortcut })}
      style={{
        all: 'unset',
        boxSizing: 'border-box',
        cursor: 'text',
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        width: 'min(440px, 100%)',
        height: 38,
        padding: '0 10px 0 12px',
        borderRadius: 10,
        border: `1px solid ${token.colorBorder}`,
        background: token.colorBgContainer,
        color: token.colorTextTertiary,
        fontSize: 14,
      }}
    >
      <SearchOutlined />
      <span style={{ flex: 1 }}>{label}</span>
      <kbd className="inv-kbd" title={t('Shortcut: {{key}}', { key: shortcut })}>
        {shortcut}
      </kbd>
    </button>
  );
}

export function SearchField({
  placeholder,
  value,
  onChange,
  allowClear,
  style,
  addon,
}: {
  placeholder: string;
  value?: string;
  onChange?: (q: string) => void;
  allowClear?: boolean;
  style?: CSSProperties;
  addon?: ReactNode;
}) {
  const { token } = theme.useToken();
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', ...style }}>
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange?.(e.target.value)}
        style={{
          flex: '1 1 200px',
          minWidth: 0,
          height: 38,
          padding: '0 12px',
          borderRadius: 10,
          border: `1px solid ${token.colorBorder}`,
          background: token.colorBgContainer,
          fontSize: 14,
        }}
      />
      {allowClear && value ? (
        <button type="button" onClick={() => onChange?.('')} style={{ fontSize: 13, color: token.colorTextSecondary }}>
          {t('Clear')}
        </button>
      ) : null}
      {addon}
    </div>
  );
}
