import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { buildFluticsTheme } from '../../src/flutics-ui';
import CadastroApp from '../../src/main';
import '../../../../docs/design/tokens/global.css';

// Cadastro's accent is not in the shared FLUTICS_ACCENTS set; override the primary locally so the
// harness screenshots show the manifest colour without editing (and re-syncing) the shared theme.
const CADASTRO_ACCENT = '#15803D';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

function cadastroTheme(mode: 'light' | 'dark') {
  const base = buildFluticsTheme(mode, 'sales');
  return { ...base, token: { ...base.token, colorPrimary: CADASTRO_ACCENT, colorInfo: CADASTRO_ACCENT, colorLink: CADASTRO_ACCENT } };
}

function HarnessRoot() {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);
  return (
    <ConfigProvider locale={ptBR} theme={cadastroTheme(isDark ? 'dark' : 'light')}>
      <App>
        <CadastroApp />
      </App>
    </ConfigProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HarnessRoot />
  </StrictMode>,
);
