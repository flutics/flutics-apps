import { Button, theme } from 'antd';
import { t } from '../i18n';
import { SearchOutlined, SwapOutlined } from '@ant-design/icons';
import { navigateApp } from '@flutics/sdk';
import { Brand } from './Sidebar';


export function HeaderBar({ onSearchOpen, mobile }: { onSearchOpen: () => void; mobile: boolean }) {
  const { token } = theme.useToken();
  return (
    <header
      style={{
        position: 'sticky',
        top: 0,
        zIndex: 20,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        height: mobile ? 56 : 60,
        padding: mobile ? '0 14px' : '0 28px',
        borderBottom: `1px solid ${token.colorBorderSecondary}`,
        background: `${token.colorBgContainer}e6`,
        backdropFilter: 'saturate(180%) blur(10px)',
      }}
    >
      {mobile ? (
        <>
          <div style={{ flex: 1 }}>
            <Brand />
          </div>
          <Button shape="circle" icon={<SearchOutlined />} aria-label={t('Search')} onClick={onSearchOpen} />
        </>
      ) : (
        <>
          <button
            type="button"
            onClick={onSearchOpen}
            className="inv-searchbtn"
            aria-label={t('Search (shortcut /)')}
            style={{
              all: 'unset',
              boxSizing: 'border-box',
              cursor: 'text',
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              width: 'min(440px, 100%)',
              height: 38,
              padding: '0 10px 0 12px',
              borderRadius: 10,
              border: `1px solid ${token.colorBorder}`,
              background: token.colorBgContainer,
              color: token.colorTextTertiary,
              fontSize: 14,
            }}
          >
            <SearchOutlined />
            <span style={{ flex: 1 }}>{t('Search items, suppliers, purchase drafts…')}</span>
            <kbd className="inv-kbd" title={t('Shortcut: /')}>/</kbd>
          </button>
          <div style={{ flex: 1 }} />
          <Button type="primary" icon={<SwapOutlined />} onClick={() => navigateApp('/movimentar')}>
            {t('Move stock')}
          </Button>
        </>
      )}
    </header>
  );
}
