import type { ReactNode } from 'react';
import { ConfigProvider, Input, theme } from 'antd';
import { MessageOutlined, SearchOutlined } from '@ant-design/icons';
import {
  fluticsFormValidateMessages,
  fluticsPageMainStyle,
  fluticsPtBrLocale,
  fluticsShellCss,
  isDarkToken,
  useBreakpoint,
} from '../flutics-ui';
import { Brand, Sidebar } from './Sidebar';
import { MobileTabBar } from './MobileTabBar';

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const dark = isDarkToken(token);
  const mobile = useBreakpoint(767);
  const brand = <Brand icon={<MessageOutlined />} fallbackName="Inbox" />;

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
      <style>{fluticsShellCss(token, 'inbox-root')}</style>
      <div className="inbox-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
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
            {mobile ? brand : <Input prefix={<SearchOutlined />} placeholder="Buscar conversas e contatos" aria-label="Buscar conversas e contatos" style={{ maxWidth: 440 }} />}
          </header>
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && <MobileTabBar />}
      </div>
    </ConfigProvider>
  );
}
