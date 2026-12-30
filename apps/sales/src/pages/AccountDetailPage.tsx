import { t } from '../i18n';
import { useState } from 'react';
import { Button, Typography } from 'antd';
import { EditOutlined, PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import { Link, action, useQuery } from '@flutics/sdk';
import { InlineField, notifyChanged, useRefetchOnChange } from '../flutics-ui';
import { AccountForm, ActivityForm, AddressForm, LinkContactForm, OpportunityForm } from '../components/crmForms';
import type { SalesAccountContactRow, SalesAccountRow, SalesActivityRow, SalesAddressRow, SalesPipelineOppRow } from '../flutics-ui';
import { RelatedPanel } from '../components/RelatedPanel';
import { accountContactKey, opportunityColumns, roleColumns, useActivityColumns } from '../components/relatedColumns';
import { EmptyState, Field, PageHeader, Panel, Pill, queryFallback, tabular, type Tone } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor } from '../utils/formatMoney';
import { ACCOUNT_STATUS_LABEL, ADDRESS_KIND_LABEL, ORDER_STATUS_LABEL, SEGMENT_LABEL, formatDatePt, options } from '../utils/labels';

const STATUS_TONE: Record<string, Tone> = { active: 'success', prospect: 'info', inactive: 'neutral' };

type AccountDetail = SalesAccountRow & { notes?: string | null; payment_term_name?: string | null };
type OrderRow = { id: string; number: string; status: string; promised_date: string | null; total_minor: number; currency: string };

const text = (v: unknown) => (v == null || v === '' ? '—' : String(v));

export function AccountDetailPage({ accountId }: { accountId: string }) {
  const mobile = useBreakpoint(767);
  const detail = useQuery<AccountDetail>('account_detail', { account_id: accountId });
  const contacts = useQuery<SalesAccountContactRow>('account_contacts', { account_id: accountId });
  const addresses = useQuery<SalesAddressRow>('addresses_list', { account_id: accountId });
  const opps = useQuery<SalesPipelineOppRow>('pipeline', { account_id: accountId });
  const orders = useQuery<OrderRow>('orders_list', { account_id: accountId });
  const activities = useQuery<SalesActivityRow>('activities_list', { account_id: accountId });
  useRefetchOnChange(detail, contacts, addresses, opps, orders, activities);
  const [form, setForm] = useState<'edit' | 'activity' | 'opportunity' | 'contact' | 'address' | null>(null);
  const [address, setAddress] = useState<SalesAddressRow>();
  const close = () => {
    setForm(null);
    setAddress(undefined);
  };
  const activityColumns = useActivityColumns(false);
  const row = detail.rows[0];

  const fallback = queryFallback(detail, t('Company'));
  if (fallback) return fallback;
  if (!row) return <EmptyState title={t('Company not found')} description={t('It may have been removed. Go back to the list of companies.')} />;

  const status = row.status;
  // save_account requires the legal name on every call; other omitted fields keep their value.
  const save = (field: string) => async (value: unknown) => {
    await action('save_account', { id: row.id, legal_name: row.legal_name, [field]: value });
    notifyChanged();
  };
  return (
    <>
      <PageHeader
        back={{ to: '/empresas', label: t('Companies') }}
        title={text(row.trade_name ?? row.legal_name)}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pill tone={STATUS_TONE[status] ?? 'neutral'}>{ACCOUNT_STATUS_LABEL[status] ?? text(status)}</Pill>
            {row.legal_name}
          </span>
        }
        extra={
          <>
            <Button icon={<EditOutlined />} onClick={() => setForm('edit')}>
              {t('Document and price list')}
            </Button>
            <Button icon={<ScheduleOutlined />} onClick={() => setForm('activity')}>
              {t('New activity')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm('opportunity')}>
              {t('New opportunity')}
            </Button>
          </>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 2fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <RelatedPanel title={t('Opportunities')} query={opps} columns={opportunityColumns(false)} empty={t('No opportunities with this company.')} />
          <RelatedPanel
            title={t('Orders')}
            query={orders}
            empty={t('No orders from this company.')}
            columns={[
              { title: t('Order'), dataIndex: 'number', render: (v: string, r) => <Link to={`/pedidos/${r.id}`}>{v}</Link> },
              { title: 'Status', dataIndex: 'status', render: (v: string) => ORDER_STATUS_LABEL[v] ?? v },
              { title: t('Promised delivery'), dataIndex: 'promised_date', render: (v: string | null) => formatDatePt(v) },
              { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
            ]}
          />
          <RelatedPanel title={t('Activities')} query={activities} columns={activityColumns} empty={t('No activity recorded.')} />
        </div>
        <div style={{ display: 'grid', gap: 16, minWidth: 0, order: mobile ? -1 : 0 }}>
          <Panel title={t('Data')}>
            <div style={{ display: 'grid', gap: 14 }}>
              <Field label={t('Legal name')}><InlineField kind="text" label={t('Legal name')} required maxLength={240} value={row.legal_name} onSave={save('legal_name')} /></Field>
              <Field label={t('Trade name')}><InlineField kind="text" label={t('Trade name')} maxLength={240} value={row.trade_name} onSave={save('trade_name')} /></Field>
              <Field label={t('Status')}><InlineField kind="select" label={t('Status')} value={row.status} options={options(ACCOUNT_STATUS_LABEL)} onSave={save('status')} /></Field>
              <Field label={t('Document')}>{row.tax_id ? `${row.tax_id_type.toUpperCase()} ${row.tax_id}` : '—'}</Field>
              <Field label={t('Segment')}><InlineField kind="select" label={t('Segment')} value={row.segment} options={options(SEGMENT_LABEL)} onSave={save('segment')} /></Field>
              <Field label={t('Payment terms')}><InlineField kind="text" label={t('Payment terms')} maxLength={120} value={row.payment_terms} onSave={save('payment_terms')} /></Field>
              <Field label={t('Standard installment')}>{text(row.payment_term_name)}</Field>
              <Field label={t('Assignee')}>{text(row.owner_name)}</Field>
              <Field label={t('Notes')}><InlineField kind="text" multiline label={t('Notes')} maxLength={4000} value={row.notes ?? null} onSave={save('notes')} /></Field>
            </div>
          </Panel>
          <RelatedPanel
            narrow
            title={t('Contacts')}
            query={contacts}
            rowKey={accountContactKey}
            columns={roleColumns('contact')}
            empty={t('No linked contacts.')}
            extra={
              <Button size="small" onClick={() => setForm('contact')}>
                {t('Link')}
              </Button>
            }
          />
          <RelatedPanel
            narrow
            title={t('Addresses')}
            extra={
              <Button size="small" onClick={() => setForm('address')}>
                {t('Add')}
              </Button>
            }
            query={addresses}
            empty={t('No registered address.')}
            columns={[
              {
                title: t('Address'),
                dataIndex: 'line1',
                render: (v: string, r) => (
                  <>
                    <div style={{ fontSize: 12, color: 'inherit', opacity: 0.65 }}>{ADDRESS_KIND_LABEL[r.kind] ?? r.kind}{r.is_default ? t(' · default') : ''}</div>
                    {[v, [r.city, r.region].filter(Boolean).join('/'), r.postal_code].filter(Boolean).join(', ')}
                    <div>
                      <Typography.Link
                        style={{ fontSize: 12 }}
                        onClick={() => {
                          setAddress(r);
                          setForm('address');
                        }}
                      >
                        {t('Edit')}
                      </Typography.Link>
                    </div>
                  </>
                ),
              },
            ]}
          />
        </div>
      </div>
      <AccountForm open={form === 'edit'} record={row} onClose={close} />
      <ActivityForm open={form === 'activity'} accountId={accountId} onClose={close} />
      <OpportunityForm open={form === 'opportunity'} accountId={accountId} onClose={close} />
      <LinkContactForm open={form === 'contact'} accountId={accountId} onClose={close} />
      <AddressForm open={form === 'address'} accountId={accountId} record={address} onClose={close} />
    </>
  );
}
