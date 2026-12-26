import type { ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { ReadOutlined } from '@ant-design/icons';
import { fluticsFormValidateMessages, fluticsPtBrLocale, fluticsShellCss } from '../flutics-ui';

/** Anonymous student surface: reached by a link token, used on a phone. No sidebar; a single
 * centered column that stays comfortable on a desktop preview. */
export function StudentShell({ title, children }: { title?: ReactNode; children: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <ConfigProvider locale={fluticsPtBrLocale} form={{ validateMessages: fluticsFormValidateMessages }}>
      <style>{fluticsShellCss(token, 'hw-student')}</style>
      <div className="hw-student" style={{ minHeight: '100vh', background: token.colorBgLayout }}>
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 20,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            height: 56,
            padding: '0 16px',
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
            background: `${token.colorBgContainer}f0`,
            backdropFilter: 'saturate(180%) blur(10px)',
          }}
        >
          <span
            aria-hidden
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              display: 'grid',
              placeItems: 'center',
              color: '#fff',
              fontSize: 14,
              background: `linear-gradient(135deg, ${token.colorPrimary}, ${token.colorPrimary}cc)`,
            }}
          >
            <ReadOutlined />
          </span>
          <div style={{ minWidth: 0, lineHeight: 1.25 }}>
            <div style={{ fontWeight: 650, fontSize: 14, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{title ?? 'Tarefas'}</div>
            <div style={{ fontSize: 11.5, color: token.colorTextTertiary }}>Colégio Horizonte</div>
          </div>
        </header>
        <main style={{ width: '100%', maxWidth: 560, margin: '0 auto', boxSizing: 'border-box', padding: '18px 16px 40px' }}>{children}</main>
      </div>
    </ConfigProvider>
  );
}
