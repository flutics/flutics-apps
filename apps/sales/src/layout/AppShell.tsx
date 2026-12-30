import { useEffect, useState, type ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { useLocale } from '@flutics/sdk';
import { Sidebar } from './Sidebar';
import { HeaderBar } from './Header';
import { MobileTabBar } from './MobileTabBar';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { OrderForm } from '../components/orderForms';
import {
  fluticsPageMainStyle,
  fluticsShellCss,
  antdLocale,
  validateMessages,
  isDarkToken,
} from '../flutics-ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { salesPrintCss } from './printCss';

const standalone = typeof window !== 'undefined' && window.parent === window;

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null;
  return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const locale = useLocale();
  const dark = isDarkToken(token);
  const mobile = useBreakpoint(767);
  const [searchOpen, setSearchOpen] = useState(false);
  const [newOrder, setNewOrder] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const slash = e.key === '/' && !e.metaKey && !e.ctrlKey && !e.altKey && !isTyping(e.target);
      const cmdK = standalone && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k';
      if (slash || cmdK) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <ConfigProvider
      key={locale}
      locale={antdLocale(locale)}
      form={{ validateMessages: validateMessages(locale) }}
      theme={{
        components: {
          Table: { cellPaddingBlock: 13, cellPaddingInline: 16, headerBorderRadius: 0, rowHoverBg: dark ? '#1b2130' : '#F7FAF9' },
          Segmented: { itemSelectedBg: token.colorBgContainer, trackPadding: 3, borderRadius: 9, borderRadiusSM: 7 },
          Tabs: { horizontalItemPadding: '10px 0', titleFontSize: 14 },
        },
      }}
    >
      <style>{`${fluticsShellCss(token, 'sales-root')}${salesPrintCss('sales-root')}
.sales-root main .ant-space-vertical { max-width: 100%; }
.sales-root main .ant-space-item { max-width: 100%; min-width: 0; }
.sales-root .ant-alert { max-width: 100%; }
`}</style>
      <div className="sales-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
        {!mobile && <Sidebar />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <HeaderBar mobile={mobile} onSearchOpen={() => setSearchOpen(true)} onNewOrder={() => setNewOrder(true)} />
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && <MobileTabBar />}
        <GlobalSearchModal open={searchOpen} mobile={mobile} onClose={() => setSearchOpen(false)} />
        <OrderForm open={newOrder} onClose={() => setNewOrder(false)} />
      </div>
    </ConfigProvider>
  );
}