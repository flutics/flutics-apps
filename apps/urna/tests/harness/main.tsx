import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { buildFluticsTheme } from '../../src/flutics-ui';
import UrnaApp from '../../src/main';
import '../../../../docs/design/tokens/global.css';

// Urna's accent is not in the shared FLUTICS_ACCENTS set; override the primary locally so the harness
// screenshots show the manifest colour without editing (and re-syncing) the shared theme.
const URNA_ACCENT = '#1E3A8A';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

function urnaTheme(mode: 'light' | 'dark') {
  const base = buildFluticsTheme(mode, 'sales');
  return { ...base, token: { ...base.token, colorPrimary: URNA_ACCENT, colorInfo: URNA_ACCENT, colorLink: URNA_ACCENT } };
}

function HarnessRoot() {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);
  return (
    <ConfigProvider locale={ptBR} theme={urnaTheme(isDark ? 'dark' : 'light')}>
      <App>
        <UrnaApp />
      </App>
    </ConfigProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HarnessRoot />
  </StrictMode>,
);
