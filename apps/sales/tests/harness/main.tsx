import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import SalesApp from '../../src/main';
import { buildFluticsTheme } from '../../../../docs/design/tokens/fluticsTheme';
import '../../../../docs/design/tokens/global.css';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
if (isDark) document.documentElement.setAttribute('data-theme', 'dark');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={ptBR} theme={buildFluticsTheme(isDark ? 'dark' : 'light')}>
      <App>
        <SalesApp />
      </App>
    </ConfigProvider>
  </StrictMode>,
);