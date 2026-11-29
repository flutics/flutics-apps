import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { buildFluticsTheme } from '../../src/flutics-ui';
import RoadmapApp from '../../src/main';
import '../../../../docs/design/tokens/global.css';

// Roadmap's accent is not in the shared FLUTICS_ACCENTS set; override the primary locally so the
// harness screenshots show the manifest colour without editing (and re-syncing) the shared theme.
const ROADMAP_ACCENT = '#5E6AD2';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

function roadmapTheme(mode: 'light' | 'dark') {
  const base = buildFluticsTheme(mode, 'sales');
  return { ...base, token: { ...base.token, colorPrimary: ROADMAP_ACCENT, colorInfo: ROADMAP_ACCENT, colorLink: ROADMAP_ACCENT } };
}

function HarnessRoot() {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);
  return (
    <ConfigProvider locale={ptBR} theme={roadmapTheme(isDark ? 'dark' : 'light')}>
      <App>
        <RoadmapApp />
      </App>
    </ConfigProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HarnessRoot />
  </StrictMode>,
);
