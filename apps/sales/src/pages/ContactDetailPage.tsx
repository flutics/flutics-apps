import { t } from '../i18n';
import { useState } from 'react';
import { Button } from 'antd';
import { PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import { InlineField, notifyChanged, useRefetchOnChange } from '../flutics-ui';
import { ActivityForm, LinkContactForm } from '../components/crmForms';
import { action, useQuery } from '@flutics/sdk';
import type { SalesAccountContactRow, SalesActivityRow, SalesContactRow, SalesPipelineOppRow } from '../flutics-ui';
import { RelatedPanel } from '../components/RelatedPanel';
import { accountContactKey, opportunityColumns, roleColumns, useActivityColumns } from '../components/relatedColumns';
import { EmptyState, Field, PageHeader, Panel, queryFallback } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatInstagram } from '../utils/labels';

const text = (v: unknown) => (v == null || v === '' ? '—' : String(v));

export function ContactDetailPage({ contactId }: { contactId: string }) {
  const mobile = useBreakpoint(767);
  const detail = useQuery<SalesContactRow>('contact_detail', { contact_id: contactId });
  const companies = useQuery<SalesAccountContactRow>('account_contacts', { contact_id: contactId });
  const opps = useQuery<SalesPipelineOppRow>('pipeline', { contact_id: contactId });
  const activities = useQuery<SalesActivityRow>('activities_list', { contact_id: contactId });
  useRefetchOnChange(detail, companies, opps, activities);
  const [form, setForm] = useState<'activity' | 'company' | null>(null);
  const close = () => setForm(null);
  const activityColumns = useActivityColumns(true);
  const row = detail.rows[0];
  // save_contact requires the name on every call; other omitted fields keep their value.
  const save = (field: string) => async (value: unknown) => {
    await action('save_contact', { id: contactId, full_name: row?.full_name, [field]: value });
    notifyChanged();
  };

  const fallback = queryFallback(detail, t('Contact'));
  if (fallback) return fallback;
  if (!row) return <EmptyState title={t('Contact not found')} description={t('It may have been removed. Go back to the contact list.')} />;

  return (
    <>
      <PageHeader
        back={{ to: '/contatos', label: t('Contacts') }}
        title={<InlineField kind="text" label={t('Name')} required maxLength={200} value={row.full_name} onSave={save('full_name')} />}
        subtitle={<InlineField kind="text" label={t('Job title')} maxLength={120} placeholder={t('Add job title')} value={row.job_title} onSave={save('job_title')} />}
        extra={
          <>
            <Button icon={<ScheduleOutlined />} onClick={() => setForm('activity')}>
              {t('New activity')}
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm('company')}>
              {t('Link company')}
            </Button>
          </>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 2fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          {/* account_contacts: the same person can hold different roles at several companies. */}
          <RelatedPanel title={t('Companies')} query={companies} rowKey={accountContactKey} columns={roleColumns('account')} empty={t('No linked company.')} />
          <RelatedPanel title={t('Opportunities')} query={opps} columns={opportunityColumns(true)} empty={t('No opportunities with this contact.')} />
          <RelatedPanel title={t('Activities')} query={activities} columns={activityColumns} empty={t('No activity recorded.')} />
        </div>
        <Panel title={t('Data')} style={{ order: mobile ? -1 : 0 }}>
          <div style={{ display: 'grid', gap: 14 }}>
            <Field label="E-mail"><InlineField kind="text" label="E-mail" maxLength={240} value={row.email} onSave={save('email')} /></Field>
            <Field label={t('Phone')}><InlineField kind="text" label={t('Phone')} maxLength={40} value={row.phone} onSave={save('phone')} /></Field>
            <Field label="WhatsApp"><InlineField kind="text" label="WhatsApp" maxLength={40} value={row.whatsapp} onSave={save('whatsapp')} /></Field>
            <Field label="Instagram"><InlineField kind="text" label="Instagram" maxLength={60} value={row.instagram_handle} render={(v: string) => formatInstagram(v)} onSave={(v) => save('instagram_handle')(v && v.replace(/^@+/, '') || null)} /></Field>
            <Field label={t('Accepts marketing')}><InlineField kind="boolean" label={t('Accepts marketing')} value={!!row.marketing_opt_in} onSave={save('marketing_opt_in')} /></Field>
            <Field label={t('Assignee')}>{text(row.owner_name)}</Field>
          </div>
        </Panel>
      </div>
      <ActivityForm open={form === 'activity'} contactId={contactId} onClose={close} />
      <LinkContactForm open={form === 'company'} contactId={contactId} onClose={close} />
    </>
  );
}
