import { useState } from 'react';
import { Button, Form, Input, Popconfirm, Select, Table, theme } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { Link, action, navigateApp, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, MoneyInput, friendlyError, notifyChanged, useOptions, useRefetchOnChange } from '../flutics-ui';
import { EmptyState, PageHeader, Panel, Pill, Sku, queryFallback, tabular } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';

type ListRow = { id: string; name: string; status: string; items_count: number; accounts_count: number };
type ItemRow = { id: string; product_id: string; code: string; name: string; unit_price_minor: number; list_price_minor: number };
const STATUS = { active: 'Ativa', archived: 'Arquivada' } as const;

function ListForm({ open, onClose, record }: { open: boolean; onClose: () => void; record?: ListRow }) {
  return (
    <FormDrawer<{ name: string; status: string }>
      open={open}
      onClose={onClose}
      recordId={record?.id}
      title={record ? 'Editar tabela de preços' : 'Nova tabela de preços'}
      submitLabel={record ? 'Salvar alterações' : 'Criar tabela'}
      initialValues={record ? { name: record.name, status: record.status } : { status: 'active' }}
      onSubmit={async (v, id) => {
        await action('save_price_list', { id, ...v });
        toast(record ? 'Tabela atualizada' : 'Tabela criada');
        notifyChanged();
        if (!record) navigateApp(`/tabelas-de-preco/${id}`);
      }}
    >
      <Form.Item name="name" label="Nome" rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={80} autoFocus />
      </Form.Item>
      <Form.Item name="status" label="Situação" extra="Uma tabela arquivada deixa de valer nos novos orçamentos.">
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
  const fallback = queryFallback(list, 'Tabelas de preços');
  if (fallback) return fallback;
  return (
    <>
      <PageHeader
        title="Tabelas de preços"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            Nova tabela
          </Button>
        }
      />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading ? (
          <EmptyState title="Nenhuma tabela de preços" description="Crie uma tabela para dar a distribuidores ou grandes clientes preços próprios." action={{ label: 'Nova tabela', onClick: () => setCreating(true) }} />
        ) : (
          <Table<ListRow>
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            pagination={false}
            scroll={{ x: 520 }}
            columns={[
              { title: 'Tabela', dataIndex: 'name', render: (v, r) => <Link to={`/tabelas-de-preco/${r.id}`} style={{ fontWeight: 600, color: token.colorText }}>{v}</Link> },
              { title: 'Situação', dataIndex: 'status', render: (s: keyof typeof STATUS) => <Pill tone={s === 'active' ? 'success' : 'neutral'}>{STATUS[s] ?? s}</Pill> },
              { title: 'Produtos com preço', dataIndex: 'items_count', align: 'right', render: (v) => <span style={tabular}>{v}</span> },
              { title: 'Empresas', dataIndex: 'accounts_count', align: 'right', render: (v) => <span style={tabular}>{v}</span> },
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
      title={record ? 'Editar preço' : 'Adicionar produto'}
      submitLabel={record ? 'Salvar preço' : 'Adicionar produto'}
      initialValues={record ? { product_id: record.product_id, unit_price_minor: Number(record.unit_price_minor) } : {}}
      onSubmit={async (v, id) => {
        await action('save_price_list_item', { id, price_list_id: listId, ...v });
        toast(record ? 'Preço salvo' : 'Produto adicionado');
        notifyChanged();
      }}
    >
      <Form.Item name="product_id" label="Produto" rules={[{ required: true, message: 'Escolha o produto' }]}>
        <Select showSearch optionFilterProp="label" disabled={!!record} loading={products.loading} options={products.options} />
      </Form.Item>
      <Form.Item name="unit_price_minor" label="Preço unitário" rules={[{ required: true, message: 'Informe o preço' }]}>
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
  const fallback = queryFallback(lists, 'Tabela de preços');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Tabela não encontrada" description="Ela pode ter sido removida." action={{ label: 'Ver tabelas', onClick: () => navigateApp('/tabelas-de-preco') }} />;
  return (
    <>
      <PageHeader
        back={{ to: '/tabelas-de-preco', label: 'Tabelas de preços' }}
        title={row.name}
        subtitle={<Pill tone={row.status === 'active' ? 'success' : 'neutral'}>{STATUS[row.status as keyof typeof STATUS] ?? row.status}</Pill>}
        extra={
          <>
            <Button icon={<EditOutlined />} onClick={() => setForm('list')}>
              Editar
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm('new')}>
              Adicionar produto
            </Button>
          </>
        }
      />
      <Panel title={`Usada por ${row.accounts_count} ${row.accounts_count === 1 ? 'empresa' : 'empresas'}`} padded={false} style={{ overflow: 'hidden' }}>
        {!items.rows.length && !items.loading ? (
          <EmptyState title="Nenhum preço definido" description="Os produtos fora da tabela seguem o preço de lista." action={{ label: 'Adicionar produto', onClick: () => setForm('new') }} />
        ) : (
          <Table<ItemRow>
            rowKey="id"
            loading={items.loading}
            dataSource={items.rows}
            pagination={items.rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 560 }}
            columns={[
              { title: 'Produto', key: 'p', render: (_, r) => <><div style={{ fontWeight: 600 }}>{r.name}</div><Sku>{r.code}</Sku></> },
              { title: 'Preço de lista', dataIndex: 'list_price_minor', align: 'right', render: (v) => <span style={tabular}>{formatMinor(Number(v))}</span> },
              { title: 'Preço da tabela', dataIndex: 'unit_price_minor', align: 'right', render: (v) => <span style={{ ...tabular, fontWeight: 600 }}>{formatMinor(Number(v))}</span> },
              {
                title: '',
                key: 'a',
                align: 'right',
                render: (_, r) => (
                  <>
                    <Button size="small" type="link" onClick={() => setForm(r)}>
                      Editar
                    </Button>
                    <Popconfirm
                      title="Remover este preço?"
                      description="O produto volta ao preço de lista."
                      okText="Remover"
                      cancelText="Manter"
                      onConfirm={async () => {
                        try {
                          await action('delete_price_list_item', { item_id: r.id });
                          toast('Preço removido');
                          notifyChanged();
                        } catch (err) {
                          toast(friendlyError(err));
                        }
                      }}
                    >
                      <Button size="small" type="link" danger>
                        Remover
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
