import type { CSSProperties, ReactNode } from 'react';
import { t } from '../i18n';
import { Popover, theme } from 'antd';
import { config } from '@flutics/sdk';
import { openApp } from '../forms';
import { SUITE_APPS } from './suiteApps';

export function AppSwitcherList({ onNavigate, style }: { onNavigate?: () => void; style?: CSSProperties }) {
  const { token } = theme.useToken();
  return (
    <ul style={{ listStyle: 'none', margin: 0, padding: 0, minWidth: 200, ...style }}>
      {SUITE_APPS.map((a) => {
        const here = a.slug === config.app;
        return (
          <li key={a.slug}>
            <button
              type="button"
              disabled={here}
              onClick={() => {
                if (!here) openApp(a.slug, a.path);
                onNavigate?.();
              }}
              style={{
                all: 'unset',
                boxSizing: 'border-box',
                display: 'block',
                width: '100%',
                padding: '8px 10px',
                borderRadius: 8,
                fontSize: 14,
                fontWeight: here ? 600 : 500,
                color: here ? token.colorPrimary : token.colorText,
                cursor: here ? 'default' : 'pointer',
                background: here ? `${token.colorPrimary}14` : undefined,
              }}
            >
              {a.name}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function AppSwitcherSection({ onNavigate }: { onNavigate?: () => void }) {
  const { token } = theme.useToken();
  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: token.colorTextTertiary, padding: '4px 10px 8px' }}>
        {t('Apps')}
      </div>
      <AppSwitcherList onNavigate={onNavigate} />
    </div>
  );
}

/** Desktop: popover on the sidebar brand trigger. */
export function AppSwitcherPopover({ children }: { children: ReactNode }) {
  return (
    <Popover trigger="click" placement="bottomLeft" content={<AppSwitcherList />} arrow={false}>
      <button
        type="button"
        aria-label={t('Switch app')}
        style={{
          all: 'unset',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          borderRadius: 10,
          padding: '2px 4px',
          margin: '-2px -4px',
        }}
      >
        {children}
      </button>
    </Popover>
  );
}
