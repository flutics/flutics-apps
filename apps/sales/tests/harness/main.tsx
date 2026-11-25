import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider, theme } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import SalesApp from '../../src/main';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
if (isDark) document.documentElement.setAttribute('data-theme', 'dark');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider
      locale={ptBR}
      theme={{ algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm, token: { colorPrimary: '#2563eb' } }}
    >
      <App>
        <SalesApp />
      </App>
    </ConfigProvider>
  </StrictMode>,
);