import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigProvider } from 'antd';
import ptBR from 'antd/locale/pt_BR';
import BillingApp from '../../src/main';
import { buildFluticsTheme } from '../../../../docs/design/tokens/fluticsTheme';

const params = new URLSearchParams(window.location.search);
const isDark = params.get('theme') === 'dark';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider locale={ptBR} theme={buildFluticsTheme(isDark ? 'dark' : 'light', 'billing')}>
      <BillingApp />
    </ConfigProvider>
  </StrictMode>,
);