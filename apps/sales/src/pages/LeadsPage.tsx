import { t } from '../i18n';
import { useState } from 'react';
import { Button, Form, Input, InputNumber, Popconfirm, Segmented, Select, Table, theme } from 'antd';
import { DownloadOutlined, PlusOutlined, RocketOutlined } from '@ant-design/icons';
import { action, navigateApp, toast, useQuery } from '@flutics/sdk';
import { FormDrawer, MoneyInput, blankToNull, friendlyError, notifyChanged, useRefetchOnChange } from '../flutics-ui';
import { MetricStrip } from '../components/MetricStrip';
import { EmptyState, PageHeader, Panel, Pill, queryFallback } from '../components/ui';
import { formatMinor, tabularNums } from '../utils/formatMoney';
import { SOURCE_LABEL, options } from '../utils/labels';
import { exportCsv } from '../utils/exportCsv';
import { fromMinor } from '../flutics-ui';
import { STATUS_LABEL, STATUS_TONE, type Lead, type LeadStatus } from './leadsMeta';

type Filter = 'active' | LeadStatus;
const ACTIVE: LeadStatus[] = ['new', 'contacted', 'qualified'];

export function LeadsPage() {
  const { token } = theme.useToken();
  const result = useQuery<Lead>('leads_list', { limit: 500 });
  useRefetchOnChange(result);
  const leads = result.rows;
  const [filter, setFilter] = useState<Filter>('active');
  const [creating, setCreating] = useState(false);

  // One action at a time, keyed by lead: a double click cannot run it twice.
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (id: string, fn: () => Promise<unknown>, message: string) => {
    if (busy) return;
    setBusy(id);
    try {
      await fn();
      toast(message);
    } catch (e) {
      toast(friendlyError(e), 'error');
    } finally {
      setBusy(null);
      notifyChanged(); // also after a failure: the write may have landed before the response was lost
    }
  };
  const setStatus = (id: string, status: LeadStatus) => run(id, () => action('set_lead_status', { id, status }), t('Updated lead'));
  const convert = (id: string) =>
    run(id, async () => {
      await action('convert_lead', { id });
      navigateApp('/pipeline');
    }, t('Lead converted into opportunity'));
  const active = leads.filter((l) => ACTIVE.includes(l.status));
  const converted = leads.filter((l) => l.status === 'converted').length;
  const closed = leads.filter((l) => l.status === 'converted' || l.status === 'discarded').length;
  const rows = [...(filter === 'active' ? active : leads.filter((l) => l.status === filter))].sort((a, b) => b.score - a.score);
  const filtered = leads.length > 0; // some leads exist, just not in this segment

  const fallback = queryFallback(result, 'Leads');
  if (fallback) return fallback;

  return (
    <>
      <PageHeader
        title="Leads"
        subtitle={t('Contacts that are not yet an opportunity. Qualify and convert into company, contact and business.')}
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!rows.length}
              onClick={() =>
                void exportCsv(
                  'leads.csv',
                  [t('Company'), t('Interest'), t('Source'), t('Status'), t('Note'), t('Estimated value'), t('Next step')],
                  rows.map((r) => [r.company, r.interest, SOURCE_LABEL[r.source] ?? r.source, STATUS_LABEL[r.status], r.score, fromMinor(r.est_value_minor), r.next_step]),
                )
              }
            >
              {t('Export CSV')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreating(true)}>
              {t('New lead')}
            </Button>
          </>
        }
      />
      <NewLeadDrawer open={creating} onClose={() => setCreating(false)} />
      <MetricStrip
        compact
        items={[
          { label: t('Active leads'), value: String(active.length) },
          { label: t('Estimated value'), value: formatMinor(active.reduce((s, l) => s + Number(l.est_value_minor), 0)) },
          { label: t('New contactless'), value: String(leads.filter((l) => l.status === 'new').length), emphasize: leads.some((l) => l.status === 'new') ? 'warning' : 'default' },
          { label: t('Conversion rate'), value: `${closed ? Math.round((converted / closed) * 100) : 0}%`, emphasize: 'success' },
        ]}
      />
      <div style={{ margin: '16px 0', overflowX: 'auto' }}>
        <Segmented
          aria-label={t('Filter leads')}
          value={filter}
          onChange={(v) => setFilter(v as Filter)}
          style={{ display: 'inline-flex', flexShrink: 0 }}
          options={[
            { value: 'active', label: `${t('Active')} · ${active.length}` },
            { value: 'new', label: t('New') },
            { value: 'contacted', label: t('In contact') },
            { value: 'qualified', label: t('Qualified') },
            { value: 'converted', label: t('Converted') },
            { value: 'discarded', label: t('Discarded') },
          ]}
        />
      </div>
      <Panel padded={false} style={{ overflow: 'hidden' }}>
        {!rows.length && !result.loading ? (
          filtered ? (
            <EmptyState icon={<RocketOutlined />} title={t('No leads in this status')} description={t('Choose another status or register a lead.')} action={filter === 'active' ? { label: t('New lead'), onClick: () => setCreating(true) } : { label: t('View assets'), onClick: () => setFilter('active') }} />
          ) : (
            <EmptyState
              icon={<RocketOutlined />}
              title={t('No leads')}
              description={t('Leads from the website, Inbox and referrals appear here until they become opportunities.')}
              action={{ label: t('New lead'), onClick: () => setCreating(true) }}
            />
          )
        ) : (
        <Table<Lead>
          loading={result.loading}
          size="middle"
          pagination={false}
          rowKey="id"
          dataSource={rows}
          scroll={{ x: 900 }}
          columns={[
            { title: t('Company'), dataIndex: 'company', render: (c: string, r) => (<><div style={{ fontWeight: 600 }}>{c}</div><div style={{ fontSize: 12, color: token.colorTextTertiary }}>{r.contact_role}</div></>) },
            { title: t('Interest'), dataIndex: 'interest', width: 280 },
            { title: t('Source'), dataIndex: 'source', render: (s: string) => SOURCE_LABEL[s] ?? s },
            { title: t('Status'), dataIndex: 'status', render: (s: LeadStatus) => <Pill tone={STATUS_TONE[s]}>{STATUS_LABEL[s]}</Pill> },
            { title: t('Note'), dataIndex: 'score', align: 'right', onCell: () => ({ style: tabularNums }) },
            { title: t('Estimated value'), dataIndex: 'est_value_minor', align: 'right', onCell: () => ({ style: tabularNums }), render: (v: number) => formatMinor(v) },
            { title: t('Next step'), dataIndex: 'next_step' },
            {
              title: t('Action'),
              key: 'act',
              align: 'right',
              render: (_: unknown, r) => {
                if (r.status === 'discarded') return <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => setStatus(r.id, 'new')} aria-label={t('Reopen {{company}}', { company: r.company })}>{t('Reopen')}</Button>;
                if (r.status === 'converted') return <span style={{ fontSize: 12, color: token.colorTextTertiary }}>{t('{{n}} days ago', { n: r.received_days_ago })}</span>;
                return (
                  <span style={{ display: 'inline-flex', gap: 8 }}>
                    {r.status === 'new' && <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => setStatus(r.id, 'contacted')} aria-label={t('Mark {{company}} as contacted', { company: r.company })}>{t('In contact')}</Button>}
                    {r.status === 'contacted' && <Button size="small" loading={busy === r.id} disabled={!!busy} onClick={() => setStatus(r.id, 'qualified')} aria-label={t('Qualify {{company}}', { company: r.company })}>{t('Qualify')}</Button>}
                    {r.status === 'qualified' && (
                      <Popconfirm title={t('Create company, contact and opportunity?')} okText={t('Convert')} cancelText={t('Back')} onConfirm={() => convert(r.id)}>
                        <Button size="small" type="primary" loading={busy === r.id} disabled={!!busy} aria-label={t('Convert {{company}}', { company: r.company })}>{t('Convert')}</Button>
                      </Popconfirm>
                    )}
                    <Popconfirm title={t('Discard this lead?')} okText={t('Discard')} okButtonProps={{ danger: true }} cancelText={t('Back')} onConfirm={() => setStatus(r.id, 'discarded')}>
                      <Button size="small" type="text" danger loading={busy === r.id} disabled={!!busy} aria-label={t('Discard {{company}}', { company: r.company })}>{t('Discard')}</Button>
                    </Popconfirm>
                  </span>
                );
              },
            },
          ]}
        />
        )}
      </Panel>
    </>
  );
}

function NewLeadDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <FormDrawer<Record<string, unknown>>
      open={open}
      onClose={onClose}
      title={t('New lead')}
      submitLabel={t('Create lead')}
      initialValues={{ source: 'other', est_value_minor: 0, score: 50 }}
      onSubmit={async (v, id) => {
        await action('save_lead', { id, ...blankToNull(v), est_value_minor: Number(v.est_value_minor ?? 0) });
        toast(t('Lead created'));
        notifyChanged();
      }}
    >
      <Form.Item name="company" label={t('Company')} rules={[{ required: true, whitespace: true }]}>
        <Input maxLength={240} autoFocus />
      </Form.Item>
      <Form.Item name="contact_name" label={t('Contact')}>
        <Input maxLength={200} />
      </Form.Item>
      <Form.Item name="contact_role" label={t('Job title')}>
        <Input maxLength={120} />
      </Form.Item>
      <Form.Item name="email" label="E-mail" rules={[{ type: 'email', message: t('Invalid e-mail') }]}>
        <Input maxLength={320} />
      </Form.Item>
      <Form.Item name="phone" label={t('Phone')}>
        <Input maxLength={40} />
      </Form.Item>
      <Form.Item name="source" label={t('Source')}>
        <Select options={options(SOURCE_LABEL)} />
      </Form.Item>
      <Form.Item name="interest" label={t('Interest')}>
        <Input.TextArea maxLength={400} rows={2} />
      </Form.Item>
      <Form.Item name="est_value_minor" label={t('Estimated value')}>
        <MoneyInput />
      </Form.Item>
      <Form.Item name="score" label={t('Note')}>
        <InputNumber min={0} max={100} precision={0} style={{ width: '100%' }} />
      </Form.Item>
    </FormDrawer>
  );
}
