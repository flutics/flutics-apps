import type { ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { ReadOutlined } from '@ant-design/icons';
import { Link } from '@flutics/sdk';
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
  const brand = <Brand icon={<ReadOutlined />} fallbackName="Tarefas" />;

  return (
    <ConfigProvider
      locale={fluticsPtBrLocale}
      form={{ validateMessages: fluticsFormValidateMessages }}
      theme={{
        components: {
          Table: { cellPaddingBlock: 13, cellPaddingInline: 16, headerBorderRadius: 0, rowHoverBg: dark ? '#1c1a2b' : '#F8F6FD' },
          Segmented: { itemSelectedBg: token.colorBgContainer, trackPadding: 3, borderRadius: 9, borderRadiusSM: 7 },
        },
      }}
    >
      <style>{fluticsShellCss(token, 'hw-root')}</style>
      <div className="hw-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
        {!mobile && <Sidebar brand={brand} />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <header
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 20,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              height: mobile ? 56 : 60,
              padding: mobile ? '0 14px' : '0 28px',
              borderBottom: `1px solid ${token.colorBorderSecondary}`,
              background: `${token.colorBgContainer}e6`,
              backdropFilter: 'saturate(180%) blur(10px)',
            }}
          >
            {mobile ? brand : <span style={{ fontSize: 13, color: token.colorTextTertiary }}>Painel do professor</span>}
            <Link
              to="/aluno"
              className="inv-searchbtn"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                height: 34,
                padding: '0 12px',
                borderRadius: 9,
                fontSize: 13,
                fontWeight: 500,
                color: token.colorTextSecondary,
                border: `1px solid ${token.colorBorder}`,
              }}
            >
              <ReadOutlined /> Modo aluno
            </Link>
          </header>
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && <MobileTabBar />}
      </div>
    </ConfigProvider>
  );
}
