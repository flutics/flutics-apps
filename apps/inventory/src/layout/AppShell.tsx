import { useEffect, useState, type ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { Sidebar } from './Sidebar';
import { HeaderBar } from './Header';
import { MobileTabBar } from './MobileTabBar';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { isDarkToken } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';

type Token = ReturnType<typeof theme.useToken>['token'];

// App-local polish that inline styles can't express (hover, focus, antd internals).
function css(t: Token, dark: boolean) {
  return `
.inv-root { color: ${t.colorText}; -webkit-font-smoothing: antialiased; }
.inv-root a { text-decoration: none; }
.inv-root :focus-visible { outline: 2px solid ${t.colorPrimary}; outline-offset: 2px; border-radius: 6px; }
.inv-nav:hover:not(.inv-nav-active) { background: ${t.colorFillTertiary}; }
.inv-back:hover { color: ${t.colorPrimary} !important; }
.inv-searchbtn:hover { border-color: ${t.colorPrimary} !important; }
.inv-tile-click { transition: border-color .15s, transform .15s; }
.inv-tile-click:hover { border-color: ${t.colorPrimary}99 !important; }
.inv-rowcard { transition: background .12s, border-color .12s; }
.inv-rowcard:hover { background: ${t.colorFillQuaternary}; }
.inv-kbd { font: 500 11px/18px ui-monospace, Menlo, monospace; padding: 0 6px; border-radius: 5px; border: 1px solid ${t.colorBorder}; background: ${t.colorFillQuaternary}; color: ${t.colorTextSecondary}; }
.inv-root .ant-table-wrapper .ant-table { background: transparent; }
.inv-root .ant-table-wrapper .ant-table-thead > tr > th { font-size: 12px; font-weight: 500; color: ${t.colorTextTertiary}; background: ${dark ? '#171c26' : '#FAFAFB'}; }
.inv-root .ant-table-wrapper .ant-table-thead > tr > th::before { display: none; }
.inv-root .ant-table-wrapper .ant-table-tbody > tr:last-child > td { border-bottom: 0; }
.inv-root .inv-clickrows .ant-table-tbody > tr { cursor: pointer; }
.inv-root .ant-table-wrapper .ant-table-pagination { padding: 0 16px; }
.inv-root .ant-segmented { background: ${t.colorFillTertiary}; }
.inv-root .ant-tabs-nav { margin-bottom: 16px; }
`;
}

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const dark = isDarkToken(token);
  const mobile = useBreakpoint(767);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <ConfigProvider
      theme={{
        components: {
          Table: { cellPaddingBlock: 13, cellPaddingInline: 16, headerBorderRadius: 0, rowHoverBg: dark ? '#1b2130' : '#F7FAF9' },
          Segmented: { itemSelectedBg: token.colorBgContainer, trackPadding: 3, borderRadius: 9, borderRadiusSM: 7 },
          Tabs: { horizontalItemPadding: '10px 0', titleFontSize: 14 },
        },
      }}
    >
      <style>{css(token, dark)}</style>
      <div className="inv-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
        {!mobile && <Sidebar />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <HeaderBar mobile={mobile} onSearchOpen={() => setSearchOpen(true)} />
          <main style={{ width: '100%', maxWidth: 1320, margin: '0 auto', boxSizing: 'border-box', padding: mobile ? '18px 14px 96px' : '28px 32px 48px' }}>
            {children}
          </main>
        </div>
        {mobile && <MobileTabBar />}
        <GlobalSearchModal open={searchOpen} mobile={mobile} onClose={() => setSearchOpen(false)} />
      </div>
    </ConfigProvider>
  );
}
