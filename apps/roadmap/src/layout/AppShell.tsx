import type { ReactNode } from 'react';
import { Button, ConfigProvider, Select, theme } from 'antd';
import { PlusOutlined, ProjectOutlined } from '@ant-design/icons';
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
import { useApp } from '../state/app';
import { BoardDrawer, IssueDrawer, SprintDrawer } from '../components/forms';

export function AppShell({ children }: { children: ReactNode }) {
  const { token } = theme.useToken();
  const dark = isDarkToken(token);
  const mobile = useBreakpoint(767);
  const brand = <Brand icon={<ProjectOutlined />} fallbackName="Roadmap" />;
  const { boards, board, setBoardId, editing, edit } = useApp();

  return (
    <ConfigProvider
      locale={{ ...fluticsPtBrLocale, Form: { optional: '(opcional)', defaultValidateMessages: {} } }}
      form={{ validateMessages: fluticsFormValidateMessages }}
      theme={{
        components: {
          Table: { cellPaddingBlock: 12, cellPaddingInline: 16, headerBorderRadius: 0, rowHoverBg: dark ? '#1b1c2b' : '#F6F6FD' },
          Segmented: { itemSelectedBg: token.colorBgContainer, trackPadding: 3, borderRadius: 9, borderRadiusSM: 7 },
        },
      }}
    >
      <style>{fluticsShellCss(token, 'rm-root')}</style>
      <div className="rm-root" style={{ display: 'flex', minHeight: '100vh', background: token.colorBgLayout }}>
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
            {mobile && brand}
            {boards.rows.length > 0 && (
              <Select
                aria-label="Quadro"
                value={board?.id}
                onChange={setBoardId}
                options={boards.rows.map((b) => ({ value: b.id, label: b.name }))}
                popupMatchSelectWidth={false}
                style={{ width: mobile ? 130 : 220, marginLeft: mobile ? 'auto' : undefined }}
              />
            )}
            <Button type="primary" icon={<PlusOutlined />} aria-label="Nova issue" disabled={!board} onClick={() => edit({ kind: 'issue' })} style={{ marginLeft: mobile ? undefined : 'auto' }}>
              {mobile ? '' : 'Nova issue'}
            </Button>
          </header>
          <main style={fluticsPageMainStyle(mobile)}>{children}</main>
        </div>
        {mobile && <MobileTabBar />}
      </div>
      {/* Inside this ConfigProvider for pt-BR text. One at a time: mounted together, their field ids collide. */}
      {editing?.kind === 'issue' && <IssueDrawer />}
      {editing?.kind === 'board' && <BoardDrawer />}
      {editing?.kind === 'sprint' && <SprintDrawer />}
    </ConfigProvider>
  );
}
