import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { Button, Input, Select, Space, Table, theme } from 'antd';
import { DownloadOutlined, PlusOutlined } from '@ant-design/icons';
import { Link, toast, useQuery } from '@flutics/sdk';
import { useRefetchOnChange } from '../flutics-ui';
import { QuoteForm } from '../components/orderForms';
import { MetricStrip } from '../components/MetricStrip';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { EmptyState, PageHeader, Panel, Pill, queryFallback, tabular } from '../components/ui';
import { daysExpired } from '../domain/quoteExpiry';
import { fromMinor } from '../flutics-ui';
import { exportCsv } from '../utils/exportCsv';
import { formatMinor } from '../utils/formatMoney';
import { QUOTE_STATUS_LABEL, QUOTE_STATUS_TONE, formatDatePt, options } from '../utils/labels';

type QuoteRow = { id: string; number: string; status: string; valid_until: string | null; total_minor: number; currency: string; account_name: string; expired: boolean };

const shownStatus = (r: QuoteRow) => (r.expired ? 'expired' : r.status);

export function QuotesPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(767);
  const [status, setStatus] = useState<string>();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  // "Expirado" is not stored: the server flags a sent quote past its date, so the list asks for sent and filters on the flag.
  const list = useQuery<QuoteRow>('quotes_list', { status: status === 'expired' ? 'sent' : status, limit: 200 });
  useRefetchOnChange(list);
  const term = q.trim().toLowerCase();
  const rows = list.rows.filter((r) => (!status || !['sent', 'expired'].includes(status) || shownStatus(r) === status) && (!term || `${r.number} ${r.account_name}`.toLowerCase().includes(term)));
  const kpis = useMemo(() => {
    const all = list.rows;
    const draft = all.filter((r) => r.status === 'draft').length;
    const sent = all.filter((r) => r.status === 'sent' && !r.expired).length;
    const expired = all.filter((r) => r.expired).length;
    const openValue = all.filter((r) => !['declined', 'revised'].includes(r.status)).reduce((s, r) => s + Number(r.total_minor), 0);
    return { draft, sent, expired, openValue, currency: all[0]?.currency ?? 'BRL' };
  }, [list.rows]);

  const filtered = Boolean(term || status);
  const clearFilters = () => {
    setQ('');
    setStatus(undefined);
  };

  const fallback = queryFallback(list, t('Quotes'));
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title={t('Quotes')}
        subtitle={t('Proposals sent to the customer, validity and conversion into order.')}
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!rows.length}
              onClick={() => {
                if (list.rows.length >= 200) toast(t('The list is limited to 200 rows. Refine the search to export the rest.'));
                void exportCsv(
                  'orcamentos.csv',
                  [t('Number'), t('Customer'), 'Status', t('Validity'), 'Total', t('Currency')],
                  rows.map((r) => [r.number, r.account_name, QUOTE_STATUS_LABEL[shownStatus(r)] ?? r.status, formatDatePt(r.valid_until), fromMinor(r.total_minor, r.currency), r.currency]),
                );
              }}
            >
              {t('Export CSV')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              {t('New quote')}
            </Button>
          </>
        }
      />
      <MetricStrip
        compact={mobile}
        items={[
          { label: t('Drafts'), value: kpis.draft },
          { label: t('Sent'), value: kpis.sent },
          { label: t('Overdue'), value: kpis.expired, emphasize: kpis.expired ? 'warning' : 'default' },
          { label: t('Open value'), value: formatMinor(kpis.openValue, kpis.currency) },
        ]}
      />
      <Space wrap style={{ marginBottom: 16, width: '100%' }}>
        <Input allowClear placeholder={t('Search number or customer')} value={q} onChange={(e) => setQ(e.target.value)} style={{ width: mobile ? '100%' : 280 }} />
        <Select allowClear placeholder={t('Status: all')} aria-label="Status" style={{ width: 180 }} value={status} onChange={setStatus} options={options(QUOTE_STATUS_LABEL)} />
      </Space>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!rows.length && !list.loading ? (
          filtered ? (
            <EmptyState title={t('No quotes found')} description={t('Adjust the search or filters.')} action={{ label: t('Clear filters'), onClick: clearFilters }} />
          ) : (
            <EmptyState title={t('No quote')} description={t('Create a quote, add items and send it to the customer.')} action={{ label: t('New quote'), onClick: () => setCreating(true) }} />
          )
        ) : (
          <Table<QuoteRow>
            rowKey="id"
            loading={list.loading}
            dataSource={rows}
            pagination={rows.length > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 640 }}
            columns={[
              {
                title: t('Number'),
                dataIndex: 'number',
                render: (n: string, r) => (
                  <Link to={`/orcamentos/${r.id}`} style={{ fontWeight: 600, color: token.colorPrimary }}>
                    {n}
                  </Link>
                ),
              },
              { title: t('Customer'), dataIndex: 'account_name' },
              {
                title: 'Status',
                dataIndex: 'status',
                render: (_: string, r) => {
                  const shown = shownStatus(r);
                  return <Pill tone={QUOTE_STATUS_TONE[shown]}>{QUOTE_STATUS_LABEL[shown] ?? shown}</Pill>;
                },
              },
              {
                title: t('Validity'),
                dataIndex: 'valid_until',
                render: (d: string | null, r) => {
                  const late = r.expired;
                  return (
                    <span style={tabular}>
                      {formatDatePt(d)}
                      {late && <span style={{ display: 'block', fontSize: 12, color: token.colorWarning }}>{daysExpired(d!) === 1 ? t('expired {{n}} day ago', { n: 1 }) : t('expired {{n}} days ago', { n: daysExpired(d!) })}</span>}
                    </span>
                  );
                },
              },
              { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
            ]}
          />
        )}
      </Panel>
      <QuoteForm open={creating} onClose={() => setCreating(false)} />
    </>
  );
}
