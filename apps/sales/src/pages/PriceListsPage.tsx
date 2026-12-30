import { t } from '../i18n';
import { useState } from 'react';
import { Button, Form, Input, Popconfirm, Select, Table, theme } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { Link, action, navigateApp, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, MoneyInput, friendlyError, notifyChanged, useOptions, useRefetchOnChange, localized } from '../flutics-ui';
import { EmptyState, PageHeader, Panel, Pill, Sku, queryFallback, tabular } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';

type ListRow = { id: string; name: string; status: string; items_count: number; accounts_count: number };
type ItemRow = { id: string; product_id: string; code: string; name: string; unit_price_minor: number; list_price_minor: number };
const STATUS = localized({ active: 'Active', archived: 'Archived' });

function ListForm({ open, onClose, record }: { open: boolean; onClose: () => void; record?: ListRow }) {
  return (
    <FormDrawer<{ name: string; status: string }>
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title={record ? t('Edit price table') : t('New price table')}
      submitLabel={record ? t('Save changes') : t('Create table')}
      initialValues={record ? { name: record.name, status: record.status } : { status: 'active' }}
      onSubmit={async (v, id) => {
        await action('save_price_list', { id, ...v });
        toast(record ? t('Table updated') : t('Table created'));
        notifyChanged();
        if (!record) navigateApp(`/tabelas-de-preco/${id}`);
      }}
    >
      <Form.Item name="name" label={t('Name')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={80} autoFocus />
      </Form.Item>
      <Form.Item name="status" label={t('Status')} extra={t('An archived table is no longer valid in new quotes.')}>
        <Select options={Object.entries(STATUS).map(([value, label]) => ({ value, label }))} />
      </Form.Item>
    </FormDrawer>
  );
}

export function PriceListsPage() {
  const { token } = theme.useToken();
  const [creating, setCreating] = useState(false);
  const list = useQuery<ListRow>('price_lists_list', {});
  useRefetchOnChange(list);
  const fallback = queryFallback(list, t('Price lists'));
  if (fallback) return fallback;
  return (
    <>
      <PageHeader
        title={t('Price lists')}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            {t('New table')}
          </Button>
        }
      />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading ? (
          <EmptyState title={t('No price list')} description={t('Create a table to give distributors or large customers their own prices.')} action={{ label: t('New table'), onClick: () => setCreating(true) }} />
        ) : (
          <Table<ListRow>
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            pagination={false}
            scroll={{ x: 520 }}
            columns={[
              { title: t('Table'), dataIndex: 'name', render: (v, r) => <Link to={`/tabelas-de-preco/${r.id}`} style={{ fontWeight: 600, color: token.colorText }}>{v}</Link> },
              { title: t('Status'), dataIndex: 'status', render: (s: keyof typeof STATUS) => <Pill tone={s === 'active' ? 'success' : 'neutral'}>{STATUS[s] ?? s}</Pill> },
              { title: t('Priced products'), dataIndex: 'items_count', align: 'right', render: (v) => <span style={tabular}>{v}</span> },
              { title: t('Companies'), dataIndex: 'accounts_count', align: 'right', render: (v) => <span style={tabular}>{v}</span> },
            ]}
          />
        )}
      </Panel>
      <ListForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}

type ItemValues = { product_id: string; unit_price_minor: number };

function ItemForm({ open, onClose, listId, record }: { open: boolean; onClose: () => void; listId: string; record?: ItemRow }) {
  const products = useOptions<{ id: string; code: string; name: string }>('products_list', open ? { limit: 200 } : null, (p) => ({ value: p.id, label: `${p.code} ${p.name}` }));
  return (
    <FormDrawer<ItemValues>
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title={record ? t('Edit price') : t('Add product')}
      submitLabel={record ? t('Save price') : t('Add product')}
      initialValues={record ? { product_id: record.product_id, unit_price_minor: Number(record.unit_price_minor) } : {}}
      onSubmit={async (v, id) => {
        await action('save_price_list_item', { id, price_list_id: listId, ...v });
        toast(record ? t('Price saved') : t('Product added'));
        notifyChanged();
      }}
    >
      <Form.Item name="product_id" label={t('Product')} rules={[{ required: true, message: t('Choose the product') }]}>
        <Select showSearch optionFilterProp="label" disabled={!!record} loading={products.loading} options={products.options} />
      </Form.Item>
      <Form.Item name="unit_price_minor" label={t('Unit price')} rules={[{ required: true, message: t('Enter the price') }]}>
        <MoneyInput />
      </Form.Item>
    </FormDrawer>
  );
}

export function PriceListDetailPage({ listId }: { listId: string }) {
  const lists = useQuery<ListRow>('price_lists_list', {});
  const items = useQuery<ItemRow>('price_list_items', { price_list_id: listId });
  useRefetchOnChange(lists, items);
  const [form, setForm] = useState<'list' | 'new' | ItemRow | null>(null);
  const row = lists.rows.find((l) => l.id === listId);
  const fallback = queryFallback(lists, t('Price table'));
  if (fallback) return fallback;
  if (!row) return <EmptyState title={t('Table not found')} description={t('It may have been removed.')} action={{ label: t('View tables'), onClick: () => navigateApp('/tabelas-de-preco') }} />;
  return (
    <>
      <PageHeader
        back={{ to: '/tabelas-de-preco', label: t('Price lists') }}
        title={row.name}
        subtitle={<Pill tone={row.status === 'active' ? 'success' : 'neutral'}>{STATUS[row.status as keyof typeof STATUS] ?? row.status}</Pill>}
        extra={
          <>
            <Button icon={<EditOutlined />} onClick={() => setForm('list')}>
              {t('Edit')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm('new')}>
              {t('Add product')}
            </Button>
          </>
        }
      />
      <Panel title={row.accounts_count === 1 ? t('Used by {{n}} company', { n: row.accounts_count }) : t('Used by {{n}} companies', { n: row.accounts_count })} padded={false} style={{ overflow: 'hidden' }}>
        {!items.rows.length && !items.loading ? (
          <EmptyState title={t('No price set')} description={t('Products outside the table follow the list price.')} action={{ label: t('Add product'), onClick: () => setForm('new') }} />
        ) : (
          <Table<ItemRow>
            rowKey="id"
            loading={items.loading}
            dataSource={items.rows}
            pagination={items.rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 560 }}
            columns={[
              { title: t('Product'), key: 'p', render: (_, r) => <><div style={{ fontWeight: 600 }}>{r.name}</div><Sku>{r.code}</Sku></> },
              { title: t('List price'), dataIndex: 'list_price_minor', align: 'right', render: (v) => <span style={tabular}>{formatMinor(Number(v))}</span> },
              { title: t('List price'), dataIndex: 'unit_price_minor', align: 'right', render: (v) => <span style={{ ...tabular, fontWeight: 600 }}>{formatMinor(Number(v))}</span> },
              {
                title: '',
                key: 'a',
                align: 'right',
                render: (_, r) => (
                  <>
                    <Button size="small" type="link" onClick={() => setForm(r)}>
                      {t('Edit')}
                    </Button>
                    <Popconfirm
                      title={t('Remove this price?')}
                      description={t('The product returns to the list price.')}
                      okText={t('Remove')}
                      cancelText={t('Keep')}
                      onConfirm={async () => {
                        try {
                          await action('delete_price_list_item', { item_id: r.id });
                          toast(t('Price removed'));
                          notifyChanged();
                        } catch (err) {
                          toast(friendlyError(err));
                        }
                      }}
                    >
                      <Button size="small" type="link" danger>
                        {t('Remove')}
                      </Button>
                    </Popconfirm>
                  </>
                ),
              },
            ]}
          />
        )}
      </Panel>
      <ListForm open={form === 'list'} onClose={() => setForm(null)} record={row} />
      <ItemForm open={form === 'new' || (typeof form === 'object' && form !== null)} onClose={() => setForm(null)} listId={listId} record={typeof form === 'object' && form ? form : undefined} />
    </>
  );
}
