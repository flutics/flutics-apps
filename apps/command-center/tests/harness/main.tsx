import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, ConfigProvider } from 'antd';
import { buildFluticsTheme } from '@flutics/design/tokens';
import CommandCenterApp from '../../src/main';
import '../../../../docs/design/tokens/global.css';

const mode = new URLSearchParams(window.location.search).get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.setAttribute('data-theme', mode);
const base = buildFluticsTheme(mode);
// The host applies the manifest color as the app primary; dark mode needs a lighter step.
const primary = mode === 'dark' ? '#5FA98A' : '#234A3A';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider theme={{ ...base, token: { ...base.token, colorPrimary: primary, colorLink: primary } }}>
      <App>
        <CommandCenterApp />
      </App>
    </ConfigProvider>
  </StrictMode>,
);
