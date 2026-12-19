import { useMemo, useState } from 'react';
import { Button, Input, Select, Space, Table, Typography, theme } from 'antd';
import { DownloadOutlined, MergeCellsOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { Link, navigateApp, toast, useQuery } from '@flutics/sdk';
import { useDebounced, useRefetchOnChange } from '../flutics-ui';
import { AccountForm, AccountImport } from '../components/crmForms';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../components/ui';
import { EntityAvatar } from '../components/EntityAvatar';
import { ListSegmentTabs } from '../components/ListSegmentTabs';
import { MetricStrip } from '../components/MetricStrip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { ACCOUNT_STATUS_LABEL, SEGMENT_LABEL } from '../utils/labels';
import { exportCsv } from '../utils/exportCsv';

type AccountRow = {
  id: string;
  legal_name: string;
  trade_name: string | null;
  segment: string;
  status: string;
  country: string;
  kind?: string;
  owner_name?: string | null;
  contacts_count?: number;
  pipeline_open_minor?: number;
  open_orders_count?: number;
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
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const term = useDebounced(q.trim());
  const status = tab === 'all' ? undefined : tab;
  const list = useQuery<AccountRow>('accounts_list', { status, q: term || undefined, limit: 200 });
  useRefetchOnChange(list);

  const rows = useMemo(() => {
    let data = list.rows;
    if (segment) data = data.filter((r) => r.segment === segment);
    return data;
  }, [list.rows, segment]);

  const kpis = useMemo(() => {
    const all = list.rows;
    const active = all.filter((r) => r.status === 'active').length;
    const prospect = all.filter((r) => r.status === 'prospect').length;
    const pipeline = all.reduce((s, r) => s + Number(r.pipeline_open_minor ?? 0), 0);
    return { total: all.length, active, prospect, pipeline };
  }, [list.rows]);

  const filtered = Boolean(term || segment || tab !== 'all');
  const clearFilters = () => {
    setTab('all');
    setSegment(undefined);
    setQ('');
  };

  const fallback = queryFallback(list, 'Empresas');
  if (fallback) return fallback;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title="Empresas"
        subtitle="Clientes, prospects e parceiros com pipeline e pedidos em aberto."
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!rows.length}
              onClick={() => {
                if (rows.length >= 200) toast('A lista tem o limite de 200 linhas. Refine a busca para exportar o restante.');
                void exportCsv(
                  'empresas.csv',
                  ['Razão social', 'Nome fantasia', 'Segmento', 'Situação', 'Responsável', 'Contatos', 'Pipeline aberto'],
                  rows.map((r) => [r.legal_name, r.trade_name, SEGMENT_LABEL[r.segment] ?? r.segment, ACCOUNT_STATUS_LABEL[r.status] ?? r.status, r.owner_name, r.contacts_count, Number(r.pipeline_open_minor ?? 0) / 100]),
                );
              }}
            >
              Exportar CSV
            </Button>
            <Button icon={<MergeCellsOutlined />} onClick={() => navigateApp('/duplicados/empresas')}>
              Duplicados
            </Button>
            <Button icon={<UploadOutlined />} onClick={() => setImporting(true)}>
              Importar CSV
            </Button>
            <Button icon={<UploadOutlined />} onClick={() => navigateApp('/empresas/importar')}>
              Importar com revisão
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              Nova empresa
            </Button>
          </>
        }
      />

      <MetricStrip
        compact={mobile}
        items={[
          { label: 'Empresas', value: kpis.total },
          { label: 'Clientes ativos', value: kpis.active, emphasize: 'success' },
          { label: 'Prospects', value: kpis.prospect },
          { label: 'Pipeline aberto', value: formatMinor(kpis.pipeline) },
        ]}
      />

      <ListSegmentTabs
        tabs={TABS.map((t) => ({
          ...t,
          label: t.label,
        }))}
        active={tab}
        onChange={setTab}
      />

      <Space wrap style={{ width: '100%' }}>
        <Input
          placeholder="Buscar por nome"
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
        <Panel>
          {filtered ? (
            <EmptyState title="Nenhuma empresa encontrada" description="Ajuste a busca ou os filtros." action={{ label: 'Limpar filtros', onClick: clearFilters }} />
          ) : (
            <EmptyState
              title="Nenhuma empresa"
              description="Cadastre uma empresa ou importe um CSV."
              action={{ label: 'Nova empresa', onClick: () => setCreating(true) }}
              secondary={{ label: 'Importar CSV', onClick: () => navigateApp('/empresas/importar') }}
            />
          )}
        </Panel>
      ) : (
        <Table<AccountRow>
          rowKey="id"
          loading={list.loading}
          dataSource={rows}
          pagination={{ pageSize: 10, showTotal: (t) => `${t} empresas` }}
          scroll={{ x: mobile ? 800 : undefined }}
          sticky
          columns={[
            {
              title: 'Empresa',
              width: 260,
              render: (_, r) => {
                const name = r.trade_name ?? r.legal_name;
                const sub = SEGMENT_LABEL[r.segment] ?? r.segment;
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
              title: 'Situação',
              dataIndex: 'status',
              render: (s: string) => (
                <Pill tone={s === 'active' ? 'success' : s === 'prospect' ? 'info' : 'neutral'}>{ACCOUNT_STATUS_LABEL[s] ?? s}</Pill>
              ),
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
                  </span>
                ) : (
                  '—'
                ),
            },
          ]}
        />
      )}
      <AccountForm open={creating} onClose={() => setCreating(false)} />
      <AccountImport open={importing} onClose={() => setImporting(false)} />
    </Space>
  );
}