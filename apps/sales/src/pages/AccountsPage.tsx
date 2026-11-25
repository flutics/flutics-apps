import { useMemo, useState } from 'react';
import { Button, Input, Select, Space, Table, Tag, Typography, theme } from 'antd';
import { PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { Link, useQuery } from '@flutics/sdk';
import { EmptyState } from '../components/EmptyState';
import { EntityAvatar } from '../components/EntityAvatar';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { PageHeader } from '../components/PageHeader';
import { PageSkeleton } from '../components/PageSkeleton';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { ACCOUNT_STATUS_LABEL, SEGMENT_LABEL } from '../utils/labels';

type AccountRow = {
  id: string;
  legal_name: string;
  trade_name: string | null;
  segment: string;
  status: string;
  country: string;
  kind?: string;
  city?: string | null;
  region?: string | null;
  owner_name?: string | null;
  contacts_count?: number;
  pipeline_open_minor?: number;
  open_orders_count?: number;
  open_orders_minor?: number;
  receivable_minor?: number | null;
  last_interaction?: string | null;
};

const TABS = [
  { key: 'all', label: 'Todas' },
  { key: 'active', label: 'Clientes' },
  { key: 'prospect', label: 'Prospects' },
  { key: 'inactive', label: 'Inativas' },
];

export function AccountsPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [tab, setTab] = useState('all');
  const [segment, setSegment] = useState<string | undefined>();
  const [q, setQ] = useState('');
  const status = tab === 'all' ? undefined : tab;
  const list = useQuery<AccountRow>('accounts_list', { status, q: q || undefined, limit: 100 });

  const rows = useMemo(() => {
    let data = list.rows;
    if (segment) data = data.filter((r) => r.segment === segment);
    return data;
  }, [list.rows, segment]);

  if (list.loading && !list.rows.length) return <PageSkeleton />;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Empresas"
        extra={
          <>
            <Button icon={<UploadOutlined />}>Importar CSV</Button>
            <Button type="primary" icon={<PlusOutlined />}>
              Nova empresa
            </Button>
          </>
        }
      />

      <ListSegmentTabs
        tabs={TABS.map((t) => ({
          ...t,
          label: t.key === 'all' ? `Todas · ${list.rows.length}` : t.label,
        }))}
        active={tab}
        onChange={setTab}
      />

      <Space wrap style={{ width: '100%' }}>
        <Input
          placeholder="Nome, cidade ou segmento"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          style={{ width: mobile ? '100%' : 280 }}
          allowClear
        />
        <Select
          allowClear
          placeholder="Segmento"
          style={{ minWidth: 160 }}
          value={segment}
          onChange={setSegment}
          options={Object.entries(SEGMENT_LABEL).map(([value, label]) => ({ value, label }))}
        />
      </Space>

      {!rows.length && !list.loading ? (
        <EmptyState title="Nenhuma empresa" description="Cadastre uma empresa ou importe um CSV." />
      ) : (
        <Table<AccountRow>
          rowKey="id"
          loading={list.loading}
          dataSource={rows}
          pagination={{ pageSize: 10, showTotal: (t) => `${t} empresas` }}
          scroll={{ x: mobile ? 1100 : undefined }}
          sticky
          columns={[
            {
              title: 'Empresa',
              render: (_, r) => {
                const name = r.trade_name ?? r.legal_name;
                const sub = [SEGMENT_LABEL[r.segment] ?? r.segment, r.city, r.region].filter(Boolean).join(' · ');
                return (
                  <Space align="start">
                    <EntityAvatar label={name} id={r.id} />
                    <div>
                      <Link to={`/empresas/${r.id}`}>
                        <Typography.Text strong style={{ color: token.colorPrimary }}>
                          {name}
                        </Typography.Text>
                      </Link>
                      {sub ? (
                        <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                          {sub}
                        </Typography.Text>
                      ) : null}
                    </div>
                  </Space>
                );
              },
            },
            {
              title: 'Tipo',
              dataIndex: 'status',
              render: (s: string) => {
                const label = ACCOUNT_STATUS_LABEL[s] ?? s;
                const client = s === 'active';
                return (
                  <Tag
                    bordered={false}
                    style={{
                      background: client ? '#D1FAE5' : '#DBEAFE',
                      color: client ? '#047857' : '#1D4ED8',
                      fontWeight: 500,
                    }}
                  >
                    {client ? 'Cliente' : label}
                  </Tag>
                );
              },
            },
            {
              title: 'Responsável',
              render: (_, r) =>
                r.owner_name ? (
                  <Space size={8}>
                    <EntityAvatar label={r.owner_name} id={r.owner_name} size={28} />
                    <span>{r.owner_name}</span>
                  </Space>
                ) : (
                  '—'
                ),
            },
            {
              title: 'Contatos',
              align: 'center',
              render: (_, r) => <span style={tabularNums}>{r.contacts_count ?? '—'}</span>,
            },
            {
              title: 'Pipeline aberto',
              align: 'right',
              render: (_, r) =>
                r.pipeline_open_minor != null ? (
                  <span style={tabularNums}>{formatMinor(r.pipeline_open_minor)}</span>
                ) : (
                  '—'
                ),
            },
            {
              title: 'Pedidos abertos',
              align: 'right',
              render: (_, r) =>
                r.open_orders_count != null ? (
                  <span style={tabularNums}>
                    {r.open_orders_count}
                    {r.open_orders_minor != null ? ` · ${formatMinor(r.open_orders_minor)}` : ''}
                  </span>
                ) : (
                  '—'
                ),
            },
            {
              title: 'A receber',
              align: 'right',
              render: (_, r) =>
                r.receivable_minor != null ? (
                  <span style={tabularNums}>{formatMinor(r.receivable_minor)}</span>
                ) : (
                  '—'
                ),
            },
            {
              title: 'Última interação',
              render: (_, r) => r.last_interaction ?? '—',
            },
          ]}
        />
      )}
    </Space>
  );
}