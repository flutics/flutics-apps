import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigProvider } from 'antd';
import { buildFluticsTheme } from '@flutics/design/tokens';
import AppUnderTest from '@app';
import '../../../docs/design/tokens/global.css';

declare const __APP__: string;
const q = new URLSearchParams(window.location.search);
const mode = q.get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.setAttribute('data-theme', mode);
const base = buildFluticsTheme(mode);
// The host applies the manifest color as the app primary.
const primary = q.get('primary') ?? '#2563eb';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider theme={{ ...base, token: { ...base.token, colorPrimary: primary, colorLink: primary } }}>
      <AppUnderTest key={__APP__} />
    </ConfigProvider>
  </StrictMode>,
);
