import { useState } from 'react';
import { Button, Input, Select, Space, Table, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { useDebounced, useRefetchOnChange } from '../flutics-ui';
import { ProductForm } from '../components/orderForms';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, tabular } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';
import { MAKE_POLICY_LABEL, PRODUCT_STATUS_LABEL, options } from '../utils/labels';

type ProductRow = { id: string; code: string; name: string; family: string | null; finish: string | null; list_price_minor: number; currency: string; status: string; make_policy: string };

export function ProductsPage() {
  const { token } = theme.useToken();
  const [status, setStatus] = useState<string>();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<ProductRow>('products_list', { status, q: term || undefined, limit: 200 });
  useRefetchOnChange(list);

  const fallback = queryFallback(list, 'Produtos');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Produtos"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            Novo produto
          </Button>
        }
      />
      <Space wrap style={{ marginBottom: 16 }}>
        <Input allowClear placeholder="Buscar código ou nome" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 280 }} />
        <Select allowClear placeholder="Situação: todas" aria-label="Situação" style={{ width: 180 }} value={status} onChange={setStatus} options={options(PRODUCT_STATUS_LABEL)} />
      </Space>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading ? (
          <EmptyState title="Nenhum produto" description="Cadastre os produtos que entram em orçamentos e pedidos." action={{ label: 'Novo produto', onClick: () => setCreating(true) }} />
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
              { title: 'Família', dataIndex: 'family', render: (v) => v ?? '—' },
              { title: 'Obtenção', dataIndex: 'make_policy', render: (v: string) => MAKE_POLICY_LABEL[v] ?? v },
              { title: 'Situação', dataIndex: 'status', render: (s: string) => <Pill tone={s === 'active' ? 'success' : 'neutral'}>{PRODUCT_STATUS_LABEL[s] ?? s}</Pill> },
              { title: 'Preço de lista', dataIndex: 'list_price_minor', align: 'right', render: (v, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
            ]}
          />
        )}
      </Panel>
      <ProductForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
