import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { Button, Input, Space, Table, Typography, theme } from 'antd';
import { DownloadOutlined, MergeCellsOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { Link, navigateApp, toast, useQuery } from '@flutics/sdk';
import { EntityAvatar } from '../components/EntityAvatar';
import { EmptyState, PageHeader, Panel, queryFallback } from '../components/ui';
import { useDebounced, useRefetchOnChange } from '../flutics-ui';
import { ContactForm } from '../components/crmForms';
import { MetricStrip } from '../components/MetricStrip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { exportCsv } from '../utils/exportCsv';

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
};

export function ContactsPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const term = useDebounced(q.trim());
  const list = useQuery<ContactRow>('contacts_list', { q: term || undefined, limit: 200 });
  useRefetchOnChange(list);
  const rows = list.rows;

  const kpis = useMemo(() => {
    const withEmail = rows.filter((r) => r.email).length;
    const linked = rows.filter((r) => (r.companies_count ?? 0) > 0).length;
    const withWhats = rows.filter((r) => r.whatsapp || r.phone).length;
    return { total: rows.length, withEmail, linked, withWhats };
  }, [rows]);

  const filtered = Boolean(term);
  const clearFilters = () => setQ('');

  const fallback = queryFallback(list, t('Contacts'));
  if (fallback) return fallback;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <PageHeader
        title={t('Contacts')}
        subtitle={t('People linked to the funnel and order companies.')}
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!rows.length}
              onClick={() => {
                if (rows.length >= 200) toast(t('The list is limited to 200 rows. Refine the search to export the rest.'));
                void exportCsv(
                  'contatos.csv',
                  [t('Name'), t('Job title'), 'E-mail', t('Phone'), 'WhatsApp', t('Assignee'), t('Companies')],
                  rows.map((r) => [r.full_name, r.job_title, r.email, r.phone, r.whatsapp, r.owner_name, r.companies_count]),
                );
              }}
            >
              {t('Export CSV')}
            </Button>
            <Button icon={<MergeCellsOutlined />} onClick={() => navigateApp('/duplicados')}>
              {t('Duplicates')}
            </Button>
            <Button icon={<UploadOutlined />} onClick={() => navigateApp('/contatos/importar')}>
              {t('Import CSV')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              {t('New contact')}
            </Button>
          </>
        }
      />

      <MetricStrip
        compact={mobile}
        items={[
          { label: t('Contacts'), value: kpis.total },
          { label: t('With email'), value: kpis.withEmail },
          { label: t('With telephone'), value: kpis.withWhats },
          { label: t('Linked to the company'), value: kpis.linked },
        ]}
      />

      <Input
        placeholder={t('Search name or email')}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        style={{ width: mobile ? '100%' : 320 }}
        allowClear
      />

      {!rows.length && !list.loading ? (
        <Panel>
          {filtered ? (
            <EmptyState title={t('No contacts found')} description={t('Adjust the search or filters.')} action={{ label: t('Clear filters'), onClick: clearFilters }} />
          ) : (
            <EmptyState
              title={t('No contact')}
              description={t('Add a contact or import a CSV.')}
              action={{ label: t('New contact'), onClick: () => setCreating(true) }}
              secondary={{ label: t('Import CSV'), onClick: () => navigateApp('/contatos/importar') }}
            />
          )}
        </Panel>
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
              title: t('Contact'),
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
              title: t('Companies'),
              align: 'center',
              render: (_, r) => r.companies_count ?? '—',
            },
            {
              title: t('Channels'),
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
              title: t('Assignee'),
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
          ]}
        />
      )}
      <ContactForm open={creating} onClose={() => setCreating(false)} />
    </Space>
  );
}