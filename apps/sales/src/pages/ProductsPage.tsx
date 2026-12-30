import { t } from '../i18n';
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
      toast(id ? t('Category renamed') : t('Category created'));
      if (!id) setName('');
      notifyChanged();
    } catch (err) {
      toast(friendlyError(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} title={t('Product Categories')} onCancel={onClose} footer={null} destroyOnHidden>
      <Space.Compact style={{ width: '100%', marginBottom: 16 }}>
        <Input placeholder={t('New category name')} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} onPressEnter={() => name.trim() && save(undefined, name)} />
        <Button type="primary" loading={busy} disabled={!name.trim()} onClick={() => save(undefined, name)}>
          {t('Create category')}
        </Button>
      </Space.Compact>
      {!cats.rows.length && !cats.loading ? (
        <Typography.Text type="secondary">{t('No categories yet. Create one to group the catalog products.')}</Typography.Text>
      ) : (
        <Table<CategoryRow>
          rowKey="id"
          size="small"
          loading={cats.loading}
          dataSource={cats.rows}
          pagination={false}
          columns={[
            { title: t('Category'), dataIndex: 'name', render: (v, r) => <Typography.Text editable={{ onChange: (n) => n.trim() && n.trim() !== v && save(r.id, n), triggerType: ['icon', 'text'], tooltip: t('Rename') }}>{v}</Typography.Text> },
            { title: t('Products'), dataIndex: 'products_count', align: 'right', render: (v) => <span style={tabular}>{v}</span> },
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

  const fallback = queryFallback(list, t('Products'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title={t('Products')}
        extra={
          <>
            <Button onClick={() => setManaging(true)}>{t('Categories')}</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              {t('New product')}
            </Button>
          </>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input allowClear placeholder={t('Search code or name')} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 280 }} />
        <Select allowClear showSearch optionFilterProp="label" placeholder={t('Category: all')} aria-label={t('Category')} style={{ width: 200 }} value={category} onChange={setCategory} options={categories.options} />
        <Select allowClear placeholder={t('Status: all')} aria-label={t('Status')} style={{ width: 180 }} value={status} onChange={setStatus} options={options(PRODUCT_STATUS_LABEL)} />
      </Space>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading ? (
          filtered ? (
            <EmptyState title={t('No products found')} description={t('Adjust the search or filters.')} action={{ label: t('Clear filters'), onClick: clearFilters }} />
          ) : (
            <EmptyState title={t('No products')} description={t('Register the products that are included in quotes and orders.')} action={{ label: t('New product'), onClick: () => setCreating(true) }} />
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
                title: t('Product'),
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
              { title: t('Category'), dataIndex: 'category_name', render: (v) => v ?? '—' },
              { title: t('Family'), dataIndex: 'family', render: (v) => v ?? '—' },
              { title: t('Obtaining'), dataIndex: 'make_policy', render: (v: string) => MAKE_POLICY_LABEL[v] ?? v },
              { title: t('Status'), dataIndex: 'status', render: (s: string) => <Pill tone={s === 'active' ? 'success' : 'neutral'}>{PRODUCT_STATUS_LABEL[s] ?? s}</Pill> },
              { title: t('List price'), dataIndex: 'list_price_minor', align: 'right', render: (v, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
            ]}
          />
        )}
      </Panel>
      <CategoriesModal open={managing} onClose={() => setManaging(false)} />
      <ProductForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
