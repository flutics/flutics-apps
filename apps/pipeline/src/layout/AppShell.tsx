import { useEffect, type ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { ProjectOutlined } from '@ant-design/icons';
import { navigateApp } from '@flutics/sdk';
import {
  SearchTrigger,
  fluticsFormValidateMessages,
  fluticsPageMainStyle,
  fluticsPtBrLocale,
  fluticsShellCss,
  isDarkToken,
  useBreakpoint,
} from '../flutics-ui';
import { Brand, Sidebar } from './Sidebar';
import { MobileTabBar } from './MobileTabBar';

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null;
  return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const dark = isDarkToken(token);
  const mobile = useBreakpoint(767);
  const brand = <Brand icon={<ProjectOutlined />} fallbackName="Pipeline" />;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target)) {
        e.preventDefault();
        navigateApp('/busca');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <ConfigProvider
      locale={fluticsPtBrLocale}
      form={{ validateMessages: fluticsFormValidateMessages }}
      theme={{
        components: {
          Table: { cellPaddingBlock: 13, cellPaddingInline: 16, headerBorderRadius: 0, rowHoverBg: dark ? '#1b2130' : '#F7FAF9' },
          Segmented: { itemSelectedBg: token.colorBgContainer, trackPadding: 3, borderRadius: 9, borderRadiusSM: 7 },
        },
      }}
    >
      <style>{fluticsShellCss(token, 'pipeline-root')}</style>
      <div className="pipeline-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
        {!mobile && <Sidebar brand={brand} />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <header
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 20,
              display: 'flex',
              alignItems: 'center',
              height: mobile ? 56 : 60,
              padding: mobile ? '0 14px' : '0 28px',
              borderBottom: `1px solid ${token.colorBorderSecondary}`,
              background: `${token.colorBgContainer}e6`,
              backdropFilter: 'saturate(180%) blur(10px)',
            }}
          >
            {mobile ? brand : <SearchTrigger label="Buscar pedidos, produtos, clientes, faturas…" onOpen={() => navigateApp('/busca')} />}
          </header>
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && <MobileTabBar />}
      </div>
    </ConfigProvider>
  );
}
