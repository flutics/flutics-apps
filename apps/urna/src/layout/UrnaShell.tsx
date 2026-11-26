import type { ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { fluticsPtBrLocale, fluticsShellCss } from '../flutics-ui';

/** Anonymous kiosk surface: a single centered ballot-box panel, used on a phone. No app chrome. */
export function UrnaShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <ConfigProvider locale={fluticsPtBrLocale}>
      <style>{fluticsShellCss(token, 'urna-root')}</style>
      <div
        className="urna-root"
        style={{ minHeight: '100vh', background: token.colorBgLayout, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 16px 32px' }}
      >
        <div style={{ width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', color: token.colorTextTertiary, fontSize: 12.5, letterSpacing: '0.04em' }}>
            Urna de simulação · Vila Aurora
          </div>
          {children}
        </div>
      </div>
    </ConfigProvider>
  );
}
