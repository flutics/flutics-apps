import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import { buildFluticsTheme } from '../../src/flutics-ui';
import HomeworkApp from '../../src/main';
import '../../../../docs/design/tokens/global.css';

const isDark = new URLSearchParams(window.location.search).get('theme') === 'dark';
document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
const base = buildFluticsTheme(isDark ? 'dark' : 'light', 'sales');
const ACCENT = '#2F7D6B';
const theme = { ...base, token: { ...base.token, colorPrimary: ACCENT, colorInfo: ACCENT, colorLink: ACCENT } };

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={ptBR} theme={theme}>
      <App>
        <HomeworkApp />
      </App>
    </ConfigProvider>
  </StrictMode>,
);
