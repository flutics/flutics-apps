import { useState } from 'react';
import { Input, Select, Space, Table, Tag, Typography } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { QUOTE_STATUS_LABEL, formatDatePt } from '../utils/labels';

type QuoteRow = {
  id: string;
  number: string;
  status: string;
  valid_until: string | null;
  total_minor: number;
  currency: string;
  account_name: string;
};

export function QuotesPage() {
  const mobile = useBreakpoint(767);
  const [status, setStatus] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const list = useQuery<QuoteRow>('quotes_list', { status, limit: 100 });

  const filtered = list.rows.filter(
    (r) => !q || r.number.toLowerCase().includes(q.toLowerCase()) || r.account_name.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        Orçamentos
      </Typography.Title>
      <Space wrap>
        <Input
          placeholder="Buscar número ou cliente"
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
          options={Object.entries(QUOTE_STATUS_LABEL).map(([value, label]) => ({ value, label }))}
        />
      </Space>
      <Table<QuoteRow>
        rowKey="id"
        loading={list.loading}
        dataSource={filtered}
        pagination={{ pageSize: 25 }}
        scroll={{ x: mobile ? 700 : undefined }}
        columns={[
          {
            title: 'Número',
            dataIndex: 'number',
            render: (n: string, r) => (
              <Link to={`/orcamentos/${r.id}`}>
                <Typography.Text strong>{n}</Typography.Text>
              </Link>
            ),
          },
          { title: 'Cliente', dataIndex: 'account_name' },
          {
            title: 'Status',
            dataIndex: 'status',
            render: (s: string) => <Tag>{QUOTE_STATUS_LABEL[s] ?? s}</Tag>,
          },
          {
            title: 'Validade',
            dataIndex: 'valid_until',
            render: (d: string | null) => <span style={tabularNums}>{formatDatePt(d)}</span>,
          },
          {
            title: 'Total',
            dataIndex: 'total_minor',
            align: 'right',
            render: (v: number, r) => <span style={tabularNums}>{formatMinor(v, r.currency)}</span>,
          },
        ]}
      />
    </Space>
  );
}