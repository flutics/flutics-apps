import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { Button, Input, Table, theme } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { Link, navigateApp, useQuery } from '@flutics/sdk';
import { queryFallback, useDebounced, useRefetchOnChange } from '../flutics-ui';
import { ClientForm } from '../components/forms';
import { MetricStrip } from '../components/MetricStrip';
import { EmptyState, PageHeader, Panel, Pill } from '../components/ui';

type ClientRow = { id: string; legal_name: string; trade_name: string | null; tax_id: string | null; status: string; sales_account_id: string | null };

export function ClientsPage() {
  const { token } = theme.useToken();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<ClientRow>('clients_list', { q: term || undefined, limit: 200 });
  useRefetchOnChange(list);

  const activeCount = useMemo(() => list.rows.filter((r) => r.status === 'active').length, [list.rows]);
  const fromSales = useMemo(() => list.rows.filter((r) => r.sales_account_id).length, [list.rows]);

  const filtered = Boolean(term);
  const clearFilters = () => setQ('');

  const fallback = queryFallback(list, t('Customers'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title={t('Customers')}
        subtitle={t('Company profile for billing and receivables.')}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
            {t('New customer')}
          </Button>
        }
      />
      <MetricStrip
        items={[
          { label: t('Customers on the list'), value: String(list.rows.length) },
          { label: t('Active'), value: String(activeCount), emphasize: 'success' },
          { label: t('Linked to Sales'), value: String(fromSales) },
        ]}
      />
      <Input allowClear placeholder={t('Search customer')} value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 200px', minWidth: 0, maxWidth: 360, margin: '16px 0' }} />
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!list.rows.length && !list.loading ? (
          filtered ? (
            <EmptyState title={t('No customers found')} description={t('Adjust the search or filters.')} action={{ label: t('Clear filters'), onClick: clearFilters }} />
          ) : (
            <EmptyState
              title={t('No customers')}
              description={t('Register a customer or import a Sales company.')}
              action={{ label: t('New customer'), onClick: () => setCreating(true) }}
              secondary={{ label: t('Import from Sales'), onClick: () => navigateApp('/importar') }}
            />
          )
        ) : (
          <Table<ClientRow>
            rowKey="id"
            loading={list.loading}
            dataSource={list.rows}
            pagination={list.rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 560 }}
            columns={[
              {
                title: t('Customer'),
                key: 'name',
                render: (_, r) => (
                  <>
                    <Link to={`/clientes/${r.id}`} style={{ fontWeight: 600, color: token.colorText }}>
                      {r.trade_name ?? r.legal_name}
                    </Link>
                    {r.trade_name && <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{r.legal_name}</div>}
                  </>
                ),
              },
              { title: t('Document'), dataIndex: 'tax_id', render: (v: string | null) => v ?? '—' },
              { title: t('Source'), dataIndex: 'sales_account_id', render: (v: string | null) => (v ? t('Sales') : t('Billing')) },
              { title: t('Status'), dataIndex: 'status', render: (s: string) => <Pill tone={s === 'active' ? 'success' : 'neutral'}>{s === 'active' ? t('Enabled') : t('Inactive')}</Pill> },
            ]}
          />
        )}
      </Panel>
      <ClientForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
