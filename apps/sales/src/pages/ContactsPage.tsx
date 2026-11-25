import { useState } from 'react';
import { Button, Input, Space, Table, Tag, Typography, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { EntityAvatar } from '../components/EntityAvatar';
import { EmptyState } from '../components/EmptyState';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
import { useBreakpoint } from '../hooks/useBreakpoint';

type ContactRow = {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  instagram_handle: string | null;
  whatsapp?: string | null;
  owner_name?: string | null;
  companies_count?: number;
  awaiting_reply?: boolean;
  last_interaction?: string | null;
};

const TABS = [
  { key: 'all', label: 'Todos' },
  { key: 'unanswered', label: 'Sem resposta' },
];

export function ContactsPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const list = useQuery<ContactRow>('contacts_list', { q: q || undefined, limit: 100 });
  const rows = tab === 'unanswered' ? list.rows.filter((r) => r.awaiting_reply) : list.rows;

  if (list.loading && !list.rows.length) return <PageSkeleton />;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Contatos"
        extra={
          <Button type="primary" icon={<PlusOutlined />}>
            Novo contato
          </Button>
        }
      />

      <ListSegmentTabs tabs={TABS} active={tab} onChange={setTab} />

      <Input
        placeholder="Buscar nome, e-mail ou canal"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={{ width: mobile ? '100%' : 320 }}
        allowClear
      />

      {!rows.length && !list.loading ? (
        <EmptyState title="Nenhum contato" description="Adicione contatos ou ajuste a busca." />
      ) : (
        <Table<ContactRow>
          rowKey="id"
          loading={list.loading}
          dataSource={rows}
          pagination={{ pageSize: 10 }}
          scroll={{ x: mobile ? 900 : undefined }}
          sticky
          columns={[
            {
              title: 'Contato',
              render: (_, r) => (
                <Space align="start">
                  <EntityAvatar label={r.full_name} id={r.id} />
                  <div>
                    <Link to={`/contatos/${r.id}`}>
                      <Typography.Text strong style={{ color: token.colorPrimary }}>
                        {r.full_name}
                      </Typography.Text>
                    </Link>
                    <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                      {r.job_title ?? '—'}
                    </Typography.Text>
                  </div>
                </Space>
              ),
            },
            {
              title: 'Empresas',
              align: 'center',
              render: (_, r) => r.companies_count ?? '—',
            },
            {
              title: 'Canais',
              render: (_, r) => (
                <Space direction="vertical" size={0}>
                  {r.email ? <Typography.Text style={{ fontSize: 12 }}>{r.email}</Typography.Text> : null}
                  {r.phone ? <Typography.Text type="secondary" style={{ fontSize: 12 }}>{r.phone}</Typography.Text> : null}
                  {r.instagram_handle ? (
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {r.instagram_handle.startsWith('@') ? r.instagram_handle : `@${r.instagram_handle}`}
                    </Typography.Text>
                  ) : null}
                </Space>
              ),
            },
            {
              title: 'Responsável',
              render: (_, r) =>
                r.owner_name ? (
                  <Space size={6}>
                    <EntityAvatar label={r.owner_name} id={r.owner_name} size={26} />
                    {r.owner_name}
                  </Space>
                ) : (
                  '—'
                ),
            },
            {
              title: 'Última interação',
              render: (_, r) => (
                <Space direction="vertical" size={2}>
                  <span>{r.last_interaction ?? '—'}</span>
                  {r.awaiting_reply ? (
                    <Tag bordered={false} color="error" style={{ margin: 0 }}>
                      Sem resposta
                    </Tag>
                  ) : null}
                </Space>
              ),
            },
          ]}
        />
      )}
    </Space>
  );
}