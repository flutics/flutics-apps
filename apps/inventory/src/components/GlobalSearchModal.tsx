import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Input, Modal, Skeleton, Tag, Typography, theme } from 'antd';
import {
  AlertOutlined,
  FileTextOutlined,
  InboxOutlined,
  ShopOutlined,
} from '@ant-design/icons';
import type { InputRef } from 'antd';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { ALERT_SEVERITY } from '../utils/labels';

type SearchRow = {
  kind: string;
  id: string;
  label: string;
  subtitle: string | null;
  ref: string;
};

const KIND_META: Record<string, { title: string; icon: ReactNode; path: (id: string) => string }> = {
  item: { title: 'Itens de estoque', icon: <InboxOutlined />, path: (id) => `/item/${id}` },
  supplier: { title: 'Fornecedores', icon: <ShopOutlined />, path: (id) => `/fornecedores/${id}` },
  draft: { title: 'Minutas', icon: <FileTextOutlined />, path: (id) => `/minutas/${id}` },
  alert: { title: 'Alertas', icon: <AlertOutlined />, path: () => '/alertas' },
};

const FILTER_CHIPS = [
  { key: 'all', label: 'Tudo' },
  { key: 'item', label: 'Itens' },
  { key: 'supplier', label: 'Fornecedores' },
  { key: 'draft', label: 'Minutas' },
  { key: 'alert', label: 'Alertas' },
];

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { token } = theme.useToken();
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState('all');
  const [active, setActive] = useState(0);
  const inputRef = useRef<InputRef>(null);
  const debounced = term.trim().length >= 1 ? term.trim() : ' ';
  const search = useQuery<SearchRow>('search', { q: debounced }, { enabled: open && term.trim().length >= 1 });

  const rows = useMemo(() => {
    const all = search.rows ?? [];
    if (filter === 'all') return all;
    return all.filter((r) => r.kind === filter);
  }, [search.rows, filter]);

  const grouped = useMemo(() => {
    const map = new Map<string, SearchRow[]>();
    for (const row of rows) {
      const list = map.get(row.kind) ?? [];
      list.push(row);
      map.set(row.kind, list);
    }
    return map;
  }, [rows]);

  const flat = useMemo(() => rows, [rows]);

  useEffect(() => {
    if (open) {
      setTerm('');
      setFilter('all');
      setActive(0);
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    setActive(0);
  }, [term, filter]);

  const goTo = useCallback(
    (row: SearchRow) => {
      const meta = KIND_META[row.kind];
      if (meta) navigateApp(meta.path(row.id));
      onClose();
    },
    [onClose],
  );

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActive((i) => Math.min(i + 1, Math.max(0, flat.length - 1)));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
      }
      if (e.key === 'Enter' && flat[active]) {
        e.preventDefault();
        goTo(flat[active]);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, flat, active, goTo, onClose]);

  let idx = -1;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={560}
      styles={{ body: { padding: token.paddingMD } }}
      title={
        <Input
          ref={inputRef as never}
          size="large"
          placeholder="Buscar itens, fornecedores, minutas…"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          allowClear
          onKeyDown={(e) => e.stopPropagation()}
        />
      }
    >
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: token.marginSM }}>
        {FILTER_CHIPS.map((c) => (
          <Tag
            key={c.key}
            color={filter === c.key ? token.colorPrimary : undefined}
            style={{ cursor: 'pointer', margin: 0 }}
            onClick={() => setFilter(c.key)}
          >
            {c.label}
          </Tag>
        ))}
      </div>
      <div style={{ maxHeight: 360, overflow: 'auto' }}>
        {term.trim().length < 1 && (
          <Typography.Text type="secondary">Digite para buscar. Use ↑ ↓ Enter e Esc.</Typography.Text>
        )}
        {term.trim().length >= 1 && search.loading && <Skeleton active paragraph={{ rows: 4 }} title={false} />}
        {term.trim().length >= 1 && !search.loading && flat.length === 0 && (
          <Typography.Text type="secondary">Nenhum resultado para &quot;{term.trim()}&quot;.</Typography.Text>
        )}
        {[...grouped.entries()].map(([kind, list]) => {
          const meta = KIND_META[kind];
          if (!meta) return null;
          return (
            <div key={kind} style={{ marginBottom: token.marginMD }}>
              <Typography.Text type="secondary" style={{ fontSize: 12, fontWeight: 500 }}>
                {meta.icon} {meta.title}
              </Typography.Text>
              {list.map((row) => {
                idx += 1;
                const selected = idx === active;
                return (
                  <div
                    key={`${row.kind}-${row.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => goTo(row)}
                    style={{
                      display: 'block',
                      padding: `${token.paddingXS}px ${token.paddingSM}px`,
                      borderRadius: token.borderRadius,
                      background: selected ? token.colorPrimaryBg : undefined,
                      cursor: 'pointer',
                      marginTop: 4,
                    }}
                  >
                    <Link to={meta.path(row.id)} style={{ color: 'inherit' }} onClick={(e) => e.preventDefault()}>
                      <strong>{row.label}</strong>
                      {row.subtitle && (
                        <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
                          {row.kind === 'alert' ? (ALERT_SEVERITY[row.subtitle] ?? row.subtitle) : row.subtitle}
                        </Typography.Text>
                      )}
                    </Link>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
      <Typography.Text type="secondary" style={{ display: 'block', marginTop: token.marginMD, fontSize: 11 }}>
        ↑↓ navegar · ↵ abrir · Esc fechar
      </Typography.Text>
    </Modal>
  );
}