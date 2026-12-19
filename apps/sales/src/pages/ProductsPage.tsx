import { useState } from 'react';
import { Button, Input, Modal, Select, Space, Table, Typography, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Link, action, toast, useQuery } from '@flutics/sdk';
import { friendlyError, notifyChanged, useDebounced, useOptions, useRefetchOnChange } from '../flutics-ui';
import { ProductForm } from '../components/orderForms';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, tabular } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';
import { MAKE_POLICY_LABEL, PRODUCT_STATUS_LABEL, options } from '../utils/labels';

type ProductRow = { id: string; code: string; name: string; family: string | null; category_name: string | null; finish: string | null; list_price_minor: number; currency: string; status: string; make_policy: string };

type CategoryRow = { id: string; name: string; products_count: number };

/** Manage the product categories: add one, rename one (a renamed category keeps its products). */
function CategoriesModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const cats = useQuery<CategoryRow>('categories_list', {});
  useRefetchOnChange(cats);
  const save = async (id: string | undefined, value: string) => {
    setBusy(true);
    try {
      await action('save_category', { id: id ?? crypto.randomUUID(), name: value.trim() });
      toast(id ? 'Categoria renomeada' : 'Categoria criada');
      if (!id) setName('');
      notifyChanged();
    } catch (err) {
      toast(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} title="Categorias de produto" onCancel={onClose} footer={null} destroyOnHidden>
      <Space.Compact style={{ width: '100%', marginBottom: 16 }}>
        <Input placeholder="Nome da nova categoria" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} onPressEnter={() => name.trim() && save(undefined, name)} />
        <Button type="primary" loading={busy} disabled={!name.trim()} onClick={() => save(undefined, name)}>
          Criar categoria
        </Button>
      </Space.Compact>
      {!cats.rows.length && !cats.loading ? (
        <Typography.Text type="secondary">Nenhuma categoria ainda. Crie uma para agrupar os produtos do catálogo.</Typography.Text>
      ) : (
        <Table<CategoryRow>
          rowKey="id"
          size="small"
          loading={cats.loading}
          dataSource={cats.rows}
          pagination={false}
          columns={[
            { title: 'Categoria', dataIndex: 'name', render: (v, r) => <Typography.Text editable={{ onChange: (n) => n.trim() && n.trim() !== v && save(r.id, n), triggerType: ['icon', 'text'], tooltip: 'Renomear' }}>{v}</Typography.Text> },
            { title: 'Produtos', dataIndex: 'products_count', align: 'right', render: (v) => <span style={tabular}>{v}</span> },
          ]}
        />
      )}
    </Modal>
  );
}

export function ProductsPage() {
  const { token } = theme.useToken();
  const [status, setStatus] = useState<string>();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [managing, setManaging] = useState(false);
  const [category, setCategory] = useState<string>();
  const categories = useOptions<{ id: string; name: string }>('categories_list', {}, (c) => ({ value: c.id, label: c.name }));
  const term = useDebounced(q.trim());
  const list = useQuery<ProductRow>('products_list', { status, category_id: category, q: term || undefined, limit: 200 });
  useRefetchOnChange(list);

  const filtered = Boolean(term || status || category);
  const clearFilters = () => {
    setQ('');
    setStatus(undefined);
    setCategory(undefined);
  };

  const fallback = queryFallback(list, 'Produtos');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Produtos"
        extra={
          <>
            <Button onClick={() => setManaging(true)}>Categorias</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Novo produto
            </Button>
          </>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input allowClear placeholder="Buscar código ou nome" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 280 }} />
        <Select allowClear showSearch optionFilterProp="label" placeholder="Categoria: todas" aria-label="Categoria" style={{ width: 200 }} value={category} onChange={setCategory} options={categories.options} />
        <Select allowClear placeholder="Situação: todas" aria-label="Situação" style={{ width: 180 }} value={status} onChange={setStatus} options={options(PRODUCT_STATUS_LABEL)} />
      </Space>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading ? (
          filtered ? (
            <EmptyState title="Nenhum produto encontrado" description="Ajuste a busca ou os filtros." action={{ label: 'Limpar filtros', onClick: clearFilters }} />
          ) : (
            <EmptyState title="Nenhum produto" description="Cadastre os produtos que entram em orçamentos e pedidos." action={{ label: 'Novo produto', onClick: () => setCreating(true) }} />
          )
        ) : (
          <Table<ProductRow>
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            pagination={list.rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 720 }}
            columns={[
              {
                title: 'Produto',
                key: 'name',
                render: (_, r) => (
                  <>
                    <Link to={`/produtos/${r.id}`} style={{ fontWeight: 600, color: token.colorText }}>
                      {r.name}
                    </Link>
                    <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{[r.code, r.finish].filter(Boolean).join(', ')}</div>
                  </>
                ),
              },
              { title: 'Categoria', dataIndex: 'category_name', render: (v) => v ?? '—' },
              { title: 'Família', dataIndex: 'family', render: (v) => v ?? '—' },
              { title: 'Obtenção', dataIndex: 'make_policy', render: (v: string) => MAKE_POLICY_LABEL[v] ?? v },
              { title: 'Situação', dataIndex: 'status', render: (s: string) => <Pill tone={s === 'active' ? 'success' : 'neutral'}>{PRODUCT_STATUS_LABEL[s] ?? s}</Pill> },
              { title: 'Preço de lista', dataIndex: 'list_price_minor', align: 'right', render: (v, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
            ]}
          />
        )}
      </Panel>
      <CategoriesModal open={managing} onClose={() => setManaging(false)} />
      <ProductForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
