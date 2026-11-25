import { useEffect, useState, type ReactNode } from 'react';
import { Layout, theme } from 'antd';
import { Sidebar } from './Sidebar';
import { HeaderBar } from './Header';
import { MobileTabBar } from './MobileTabBar';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { useBreakpoint } from '../hooks/useBreakpoint';

const { Content } = Layout;

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <Layout style={{ minHeight: '100vh', background: token.colorBgLayout }}>
      {!mobile && <Sidebar />}
      <Layout>
        <HeaderBar onSearchOpen={() => setSearchOpen(true)} />
        <Content style={{ padding: mobile ? token.paddingSM : token.paddingLG, paddingBottom: mobile ? 72 : token.paddingLG }}>
          {children}
        </Content>
      </Layout>
      {mobile && <MobileTabBar />}
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </Layout>
  );
}