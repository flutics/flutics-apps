import type { ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { useLocale } from '@flutics/sdk';
import { MessageOutlined } from '@ant-design/icons';
import {
  fluticsPageMainStyle,
  fluticsShellCss,
  antdLocale,
  validateMessages,
  isDarkToken,
  useBreakpoint,
  AppSwitcherPopover,
} from '../flutics-ui';
import { Brand, Sidebar } from './Sidebar';
import { MobileTabBar } from './MobileTabBar';

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const locale = useLocale();
  const dark = isDarkToken(token);
  const mobile = useBreakpoint(767);
  const brand = (
    <AppSwitcherPopover>
      <Brand icon={<MessageOutlined />} fallbackName="Inbox" />
    </AppSwitcherPopover>
  );

  return (
    <ConfigProvider
      key={locale}
      locale={antdLocale(locale)}
      form={{ validateMessages: validateMessages(locale) }}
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
          {mobile && (
            <header
              style={{
                position: 'sticky',
                top: 0,
                zIndex: 20,
                display: 'flex',
                alignItems: 'center',
                height: 56,
                padding: '0 14px',
                borderBottom: `1px solid ${token.colorBorderSecondary}`,
                background: `${token.colorBgContainer}e6`,
                backdropFilter: 'saturate(180%) blur(10px)',
              }}
            >
              {brand}
            </header>
          )}
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && <MobileTabBar />}
      </div>
    </ConfigProvider>
  );
}
