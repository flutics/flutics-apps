import { useEffect, useState, type ReactNode } from 'react';
import { ConfigProvider, theme } from 'antd';
import { Sidebar } from './Sidebar';
import { HeaderBar } from './Header';
import { MobileTabBar } from './MobileTabBar';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { InvoiceForm } from '../components/forms';
import {
  fluticsFormValidateMessages,
  fluticsPageMainStyle,
  fluticsPtBrLocale,
  fluticsShellCss,
  isDarkToken,
} from '../flutics-ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { syncAllOrderPayments } from '../utils/orderPayments';

const standalone = typeof window !== 'undefined' && window.parent === window;

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null;
  return !!t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));
}

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const dark = isDarkToken(token);
  const mobile = useBreakpoint(767);
  const [searchOpen, setSearchOpen] = useState(false);
  const [newInvoice, setNewInvoice] = useState(false);

  // Best effort: users without the finance group are refused and the sync simply retries next session.
  useEffect(() => {
    syncAllOrderPayments().catch((e) => console.warn('order payment sync skipped', e));
  }, []);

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
      locale={fluticsPtBrLocale}
      form={{ validateMessages: fluticsFormValidateMessages }}
      theme={{
        components: {
          Table: { cellPaddingBlock: 13, cellPaddingInline: 16, headerBorderRadius: 0, rowHoverBg: dark ? '#1b2130' : '#F7FAF9' },
          Segmented: { itemSelectedBg: token.colorBgContainer, trackPadding: 3, borderRadius: 9, borderRadiusSM: 7 },
          Tabs: { horizontalItemPadding: '10px 0', titleFontSize: 14 },
        },
      }}
    >
      <style>{fluticsShellCss(token, 'billing-root')}</style>
      <div className="billing-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
        {!mobile && <Sidebar />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
          <HeaderBar mobile={mobile} onSearchOpen={() => setSearchOpen(true)} onNewInvoice={() => setNewInvoice(true)} />
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && <MobileTabBar />}
        <GlobalSearchModal open={searchOpen} mobile={mobile} onClose={() => setSearchOpen(false)} />
        <InvoiceForm open={newInvoice} onClose={() => setNewInvoice(false)} />
      </div>
    </ConfigProvider>
  );
}