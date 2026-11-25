import { useState } from 'react';
import { Input, Select, Space, Table, Tag, Typography } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { PRODUCT_STATUS_LABEL } from '../utils/labels';

type ProductRow = {
  id: string;
  code: string;
  name: string;
  family: string | null;
  finish: string | null;
  list_price_minor: number;
  currency: string;
  status: string;
  make_policy: string;
};

export function ProductsPage() {
  const mobile = useBreakpoint(767);
  const [status, setStatus] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const list = useQuery<ProductRow>('products_list', { status, q: q || undefined, limit: 100 });

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        Produtos
      </Typography.Title>
      <Space wrap>
        <Input
          placeholder="Buscar código ou nome"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ width: mobile ? '100%' : 260 }}
          allowClear
        />
        <Select
          allowClear
          placeholder="Status"
          style={{ minWidth: 160 }}
          value={status}
          onChange={setStatus}
          options={Object.entries(PRODUCT_STATUS_LABEL).map(([value, label]) => ({ value, label }))}
        />
      </Space>
      <Table<ProductRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.rows}
        pagination={{ pageSize: 25 }}
        scroll={{ x: mobile ? 800 : undefined }}
        columns={[
          {
            title: 'Código',
            dataIndex: 'code',
            render: (c: string, r) => (
              <Link to={`/produtos/${r.id}`}>
                <Typography.Text strong>{c}</Typography.Text>
              </Link>
            ),
          },
          { title: 'Nome', dataIndex: 'name' },
          { title: 'Família', dataIndex: 'family', render: (v) => v ?? '—' },
          { title: 'Acabamento', dataIndex: 'finish', render: (v) => v ?? '—' },
          { title: 'Política', dataIndex: 'make_policy' },
          {
            title: 'Preço lista',
            dataIndex: 'list_price_minor',
            align: 'right',
            render: (v, r) => <span style={tabularNums}>{formatMinor(v, r.currency)}</span>,
          },
          {
            title: 'Status',
            dataIndex: 'status',
            render: (s: string) => <Tag>{PRODUCT_STATUS_LABEL[s] ?? s}</Tag>,
          },
        ]}
      />
    </Space>
  );
}