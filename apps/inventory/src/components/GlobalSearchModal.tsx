import { t } from '../i18n';
import { localizedList } from '../flutics-ui';
import { useDeferredValue, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Input, Modal, Spin, theme } from 'antd';
import type { InputRef } from 'antd';
import {
  AlertOutlined,
  AppstoreOutlined,
  BuildOutlined,
  EnterOutlined,
  FileTextOutlined,
  InboxOutlined,
  SearchOutlined,
  ShopOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import { ALERT_SEVERITY, type Tone } from '../utils/labels';
import { Pill, Sku, toneColors } from './ui';

type SearchRow = { kind: string; id: string; label: string; subtitle: string | null; ref: string };
type Entry = { key: string; icon: ReactNode; title: ReactNode; subtitle?: ReactNode; trailing?: ReactNode; path: string; tone: Tone };

const KIND_META: Record<string, { title: string; icon: ReactNode; tone: Tone; path: (id: string) => string }> = localizedList({
  item: { title: 'Items', icon: <InboxOutlined />, tone: 'primary', path: (id) => `/item/${id}` },
  supplier: { title: 'Suppliers', icon: <ShopOutlined />, tone: 'info', path: (id) => `/fornecedores/${id}` },
  draft: { title: 'Purchase drafts', icon: <FileTextOutlined />, tone: 'warning', path: (id) => `/minutas/${id}` },
  alert: { title: 'Alerts', icon: <AlertOutlined />, tone: 'danger', path: () => '/alertas' },
});

const ORDER = ['item', 'alert', 'draft', 'supplier'];

const FILTERS = localizedList([
  { key: 'all', label: 'Everything' },
  { key: 'item', label: 'Items' },
  { key: 'alert', label: 'Alerts' },
  { key: 'draft', label: 'Purchase drafts' },
  { key: 'supplier', label: 'Suppliers' },
]);

const SHORTCUTS: Entry[] = localizedList([
  { key: 'go-estoque', icon: <AppstoreOutlined />, title: 'Go to Stock', path: '/', tone: 'neutral' },
  { key: 'go-mov', icon: <SwapOutlined />, title: 'Register movement', path: '/movimentar', tone: 'neutral' },
  { key: 'go-alertas', icon: <AlertOutlined />, title: 'View open alerts', path: '/alertas', tone: 'neutral' },
  { key: 'go-minutas', icon: <FileTextOutlined />, title: 'View purchase drafts', path: '/minutas', tone: 'neutral' },
  { key: 'go-forn', icon: <ShopOutlined />, title: 'View suppliers', path: '/fornecedores', tone: 'neutral' },
  { key: 'go-mont', icon: <BuildOutlined />, title: 'Open assembly queue', path: '/montagem', tone: 'neutral' },
]);

export function GlobalSearchModal({ open, mobile, onClose }: { open: boolean; mobile: boolean; onClose: () => void }) {
  const { token } = theme.useToken();
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState('all');
  const [active, setActive] = useState(0);
  const inputRef = useRef<InputRef>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const q = useDeferredValue(term.trim().slice(0, 120));
  const search = useQuery<SearchRow>('search', { q: q || ' ' }, { enabled: open && q.length > 0 });

  const groups = useMemo(() => {
    if (!q) return [{ title: t('Shortcuts'), entries: SHORTCUTS }];
    const rows = (search.rows ?? []).filter((r) => filter === 'all' || r.kind === filter);
    return ORDER.filter((k) => KIND_META[k])
      .map((kind) => {
        const meta = KIND_META[kind];
        const entries: Entry[] = rows
          .filter((r) => r.kind === kind)
          .map((r) => {
            const sev = kind === 'alert' ? ALERT_SEVERITY[r.subtitle ?? ''] : undefined;
            return {
              key: `${kind}-${r.id}`,
              icon: meta.icon,
              tone: meta.tone,
              path: meta.path(r.id),
              title: kind === 'item' || kind === 'alert' ? <Sku>{r.label}</Sku> : r.label,
              subtitle: kind === 'alert' ? undefined : r.subtitle,
              trailing: sev ? <Pill tone={sev.tone}>{sev.label}</Pill> : undefined,
            };
          });
        return { title: meta.title, entries };
      })
      .filter((g) => g.entries.length > 0);
  }, [q, search.rows, filter]);

  const flat = useMemo(() => groups.flatMap((g) => g.entries), [groups]);

  useEffect(() => {
    if (!open) return;
    setTerm('');
    setFilter('all');
    setActive(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 0);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => setActive(0), [q, filter]);

  useEffect(() => {
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (e: Entry | undefined) => {
    if (!e) return;
    navigateApp(e.path);
    onClose();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      go(flat[active]);
    }
  };

  let idx = -1;
  const loading = q.length > 0 && (search.loading || q !== term.trim().slice(0, 120));

  return (
    <Modal
      open={open}
      onCancel={onClose}
      afterOpenChange={(o) => o && inputRef.current?.focus()}
      footer={null}
      closable={false}
      width={mobile ? '100%' : 620}
      style={mobile ? { top: 0, maxWidth: '100%', margin: 0, paddingBottom: 0 } : { top: 96 }}
      styles={{
        content: { padding: 0, overflow: 'hidden', borderRadius: mobile ? '0 0 16px 16px' : 16 },
        body: { padding: 0 },
      }}
    >
      <div onKeyDown={onKeyDown}>
        <div style={{ padding: '14px 16px 10px', borderBottom: `1px solid ${token.colorBorderSecondary}` }}>
          <Input
            ref={inputRef}
            variant="borderless"
            size="large"
            prefix={<SearchOutlined style={{ color: token.colorTextTertiary, marginRight: 6 }} />}
            suffix={loading ? <Spin size="small" /> : <kbd className="inv-kbd">Esc</kbd>}
            placeholder={t('Search for SKU, item, supplier or draft…')}
            value={term}
            maxLength={120}
            onChange={(e) => setTerm(e.target.value)}
            style={{ padding: '4px 0', fontSize: 16 }}
            aria-label={t('Search')}
          />
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
            {FILTERS.map((f) => {
              const on = filter === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setFilter(f.key)}
                  aria-pressed={on}
                  style={{
                    border: `1px solid ${on ? token.colorPrimary : token.colorBorderSecondary}`,
                    background: on ? `${token.colorPrimary}17` : 'transparent',
                    color: on ? token.colorPrimary : token.colorTextSecondary,
                    borderRadius: 99,
                    padding: '2px 11px',
                    fontSize: 12.5,
                    fontWeight: 500,
                    cursor: 'pointer',
                    font: 'inherit',
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>
        <div ref={listRef} style={{ maxHeight: mobile ? 'calc(100vh - 170px)' : 420, overflowY: 'auto', padding: '6px 8px 10px' }}>
          {q && !loading && flat.length === 0 && (
            <div style={{ padding: '36px 16px', textAlign: 'center', color: token.colorTextSecondary }}>
              {t('Nothing found for “{{query}}”.', { query: q })}
              <div style={{ fontSize: 12.5, color: token.colorTextTertiary, marginTop: 4 }}>{t('Try the full SKU or part of the name.')}</div>
            </div>
          )}
          {groups.map((g) => (
            <div key={g.title} style={{ marginTop: 6 }}>
              <div style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase', color: token.colorTextTertiary, padding: '8px 10px 4px' }}>
                {g.title}
              </div>
              {g.entries.map((e) => {
                idx += 1;
                const i = idx;
                const on = i === active;
                const c = toneColors(token, e.tone);
                return (
                  <div
                    key={e.key}
                    role="option"
                    aria-selected={on}
                    data-active={on}
                    onMouseMove={() => active !== i && setActive(i)}
                    onClick={() => go(e)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '9px 10px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      background: on ? token.colorFillSecondary : undefined,
                    }}
                  >
                    <span style={{ width: 30, height: 30, borderRadius: 9, display: 'grid', placeItems: 'center', flexShrink: 0, background: c.bg, color: c.fg }}>
                      {e.icon}
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontWeight: 550, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.title}</span>
                      {e.subtitle && (
                        <span style={{ display: 'block', fontSize: 12.5, color: token.colorTextSecondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {e.subtitle}
                        </span>
                      )}
                    </span>
                    {e.trailing}
                    {on && <EnterOutlined style={{ color: token.colorTextTertiary, fontSize: 12 }} />}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        {!mobile && (
          <div style={{ display: 'flex', gap: 16, padding: '9px 16px', borderTop: `1px solid ${token.colorBorderSecondary}`, background: token.colorFillQuaternary, fontSize: 12, color: token.colorTextTertiary }}>
            <span><kbd className="inv-kbd">↑</kbd> <kbd className="inv-kbd">↓</kbd> navegar</span>
            <span><kbd className="inv-kbd">↵</kbd> {t('open')}</span>
            <span><kbd className="inv-kbd">Esc</kbd> {t('close')}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
