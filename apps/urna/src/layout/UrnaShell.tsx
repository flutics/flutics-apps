import type { ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { fluticsPtBrLocale, fluticsShellCss } from '../flutics-ui';

// Urna's accent is not in the shared accent set, so the shell sets it itself. Nested ConfigProviders
// merge tokens with the host theme (antd v5), so only the accent changes and light/dark is preserved.
const URNA_ACCENT = '#1E3A8A';
const accentTheme = { token: { colorPrimary: URNA_ACCENT, colorInfo: URNA_ACCENT, colorLink: URNA_ACCENT } };

/** Anonymous kiosk surface: a single centered ballot-box panel, used on a phone. No app chrome. */
export function UrnaShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  return (
    <ConfigProvider locale={fluticsPtBrLocale} theme={accentTheme}>
      <style>{`${fluticsShellCss(token, 'urna-root')}
.urna-root :focus-visible { outline-color: ${token.colorText}; }
.urna-root .urna-key:active:not(:disabled) { transform: translateY(1px); filter: brightness(0.92); }`}</style>
      <div
        className="urna-root"
        style={{ minHeight: '100vh', background: token.colorBgLayout, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '20px 16px 32px' }}
      >
        <main style={{ width: '100%', maxWidth: 460, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'center', color: token.colorTextSecondary, fontSize: 12.5, letterSpacing: '0.04em' }}>
            Urna de simulação · Vila Aurora
          </div>
          {children}
        </main>
      </div>
    </ConfigProvider>
  );
}
