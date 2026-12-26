import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { buildFluticsTheme } from '../../src/flutics-ui';
import HomeworkApp from '../../src/main';
import '../../../../docs/design/tokens/global.css';

// Homework's accent is not in the shared FLUTICS_ACCENTS set; override the primary locally so the
// harness screenshots show the manifest colour without editing (and re-syncing) the shared theme.
const HOMEWORK_ACCENT = '#6D28D9';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

function homeworkTheme(mode: 'light' | 'dark') {
  const base = buildFluticsTheme(mode, 'sales');
  return { ...base, token: { ...base.token, colorPrimary: HOMEWORK_ACCENT, colorInfo: HOMEWORK_ACCENT, colorLink: HOMEWORK_ACCENT } };
}

function HarnessRoot() {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);
  return (
    <ConfigProvider locale={ptBR} theme={homeworkTheme(isDark ? 'dark' : 'light')}>
      <App>
        <HomeworkApp />
      </App>
    </ConfigProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HarnessRoot />
  </StrictMode>,
);
