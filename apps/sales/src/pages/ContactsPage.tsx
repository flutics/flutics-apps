import { useState } from 'react';
import { Input, Space, Table, Typography } from 'antd';
import { Link, useQuery } from '@flutics/sdk';
import { useBreakpoint } from '../hooks/useBreakpoint';

type ContactRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  instagram_handle: string | null;
};

export function ContactsPage() {
  const mobile = useBreakpoint(767);
  const [q, setQ] = useState('');
  const list = useQuery<ContactRow>('contacts_list', { q: q || undefined, limit: 100 });

  return (
    <Space direction="vertical" size="middle" style={{ width: '100%' }}>
      <Typography.Title level={4} style={{ margin: 0 }}>
        Contatos
      </Typography.Title>
      <Input
        placeholder="Buscar nome ou e-mail"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={{ width: mobile ? '100%' : 320 }}
        allowClear
      />
      <Table<ContactRow>
        rowKey="id"
        loading={list.loading}
        dataSource={list.rows}
        pagination={{ pageSize: 25 }}
        columns={[
          {
            title: 'Nome',
            dataIndex: 'full_name',
            render: (n: string, r) => (
              <Link to={`/contatos/${r.id}`}>
                <Typography.Text strong>{n}</Typography.Text>
              </Link>
            ),
          },
          { title: 'E-mail', dataIndex: 'email', render: (v) => v ?? '—' },
          { title: 'Telefone', dataIndex: 'phone', render: (v) => v ?? '—' },
          { title: 'Cargo', dataIndex: 'job_title', render: (v) => v ?? '—' },
          { title: 'Instagram', dataIndex: 'instagram_handle', render: (v) => (v ? `@${v}` : '—') },
        ]}
      />
    </Space>
  );
}