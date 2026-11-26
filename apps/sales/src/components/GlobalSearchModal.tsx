import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Input, Modal, Tag, Typography, theme } from 'antd';
import {
  ApartmentOutlined,
  AppstoreOutlined,
  AuditOutlined,
  FileTextOutlined,
  InboxOutlined,
  MessageOutlined,
  RocketOutlined,
  ShopOutlined,
  ShoppingOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { InputRef } from 'antd';
import { Link, navigateApp, useQuery } from '@flutics/sdk';

type SearchRow = {
  kind: string;
  id: string;
  label: string;
  sublabel: string | null;
  ref: string;
};

// `path` navigates inside Sales; `href` opens another Flutics app (shell URL convention, see billing salesLinks).
type KindMeta = { title: string; icon: ReactNode; path: (id: string) => string; href?: boolean };

const KIND_META: Record<string, KindMeta> = {
  order: { title: 'Pedidos', icon: <ShoppingOutlined />, path: (id) => `/pedidos/${id}` },
  quote: { title: 'Orçamentos', icon: <FileTextOutlined />, path: (id) => `/orcamentos/${id}` },
  opportunity: { title: 'Oportunidades', icon: <RocketOutlined />, path: () => '/pipeline' },
  product: { title: 'Produtos', icon: <InboxOutlined />, path: (id) => `/produtos/${id}` },
  account: { title: 'Empresas', icon: <ApartmentOutlined />, path: (id) => `/empresas/${id}` },
  contact: { title: 'Contatos', icon: <UserOutlined />, path: (id) => `/contatos/${id}` },
  invoice: { title: 'Faturas', icon: <AuditOutlined />, path: (id) => `/billing#/faturas/${id}`, href: true },
  supplier: { title: 'Fornecedores', icon: <ShopOutlined />, path: (id) => `/inventory#/fornecedores/${id}`, href: true },
  stock_item: { title: 'Itens de estoque', icon: <AppstoreOutlined />, path: (id) => `/inventory#/item/${id}`, href: true },
  conversation: { title: 'Conversas', icon: <MessageOutlined />, path: (id) => `/inbox#/conversas/${id}`, href: true },
};

const FILTER_CHIPS = [{ key: 'all', label: 'Tudo' }, ...Object.entries(KIND_META).map(([key, m]) => ({ key, label: m.title }))];

export function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void; mobile?: boolean }) {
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
      if (meta?.href) window.location.assign(meta.path(row.id));
      else if (meta) navigateApp(meta.path(row.id));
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
          placeholder="Buscar pedidos, produtos, empresas, faturas…"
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
        {term.trim().length >= 1 && search.loading && <Typography.Text type="secondary">Buscando…</Typography.Text>}
        {term.trim().length >= 1 && search.error && (
          <Typography.Text type="danger" role="alert">
            Não foi possível buscar agora. Verifique sua conexão e tente de novo.
          </Typography.Text>
        )}
        {term.trim().length >= 1 && !search.loading && !search.error && flat.length === 0 && (
          <Typography.Text type="secondary">Nenhum resultado.</Typography.Text>
        )}
        {[...grouped.entries()].map(([kind, list]) => {
          const meta = KIND_META[kind];
          if (!meta) return null;
          return (
            <div key={kind} style={{ marginBottom: token.marginMD }}>
              <Typography.Text type="secondary" style={{ fontSize: 11, letterSpacing: 0.5 }}>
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
                      {row.sublabel && (
                        <Typography.Text type="secondary" style={{ marginLeft: 8 }}>
                          {row.sublabel}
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
    </Modal>
  );
}