import './setup-demo';
import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { buildFluticsTheme } from '../../src/flutics-ui';
import ImportApp from '../../src/main';
import '../../../../docs/design/tokens/global.css';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');

function HarnessRoot() {
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  }, []);
  return (
    <ConfigProvider locale={ptBR} theme={buildFluticsTheme(isDark ? 'dark' : 'light', 'billing')}>
      <App>
        <ImportApp />
      </App>
    </ConfigProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <HarnessRoot />
  </StrictMode>,
);