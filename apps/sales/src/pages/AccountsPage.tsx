import { useState } from 'react';
import { Input, Select, Space, Table, Tag, Typography } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { ACCOUNT_STATUS_LABEL, SEGMENT_LABEL } from '../utils/labels';

type AccountRow = {
  id: string;
  legal_name: string;
  trade_name: string | null;
  segment: string;
  status: string;
  country: string;
};

export function AccountsPage() {
  const mobile = useBreakpoint(767);
  const [status, setStatus] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const list = useQuery<AccountRow>('accounts_list', { status, q: q || undefined, limit: 100 });

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        Empresas
      </Typography.Title>
      <Space wrap>
        <Input
          placeholder="Buscar razão social"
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
          options={Object.entries(ACCOUNT_STATUS_LABEL).map(([value, label]) => ({ value, label }))}
        />
      </Space>
      <Table<AccountRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.rows}
        pagination={{ pageSize: 25 }}
        scroll={{ x: mobile ? 640 : undefined }}
        columns={[
          {
            title: 'Nome',
            render: (_, r) => (
              <Link to={`/empresas/${r.id}`}>
                <Typography.Text strong>{r.trade_name ?? r.legal_name}</Typography.Text>
                {r.trade_name && (
                  <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                    {r.legal_name}
                  </Typography.Text>
                )}
              </Link>
            ),
          },
          {
            title: 'Segmento',
            dataIndex: 'segment',
            render: (s: string) => SEGMENT_LABEL[s] ?? s,
          },
          {
            title: 'Status',
            dataIndex: 'status',
            render: (s: string) => <Tag>{ACCOUNT_STATUS_LABEL[s] ?? s}</Tag>,
          },
          { title: 'País', dataIndex: 'country' },
        ]}
      />
    </Space>
  );
}