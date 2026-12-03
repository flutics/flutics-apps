import { useState } from 'react';
import { Button } from 'antd';
import { EditOutlined, PlusOutlined, ScheduleOutlined } from '@ant-design/icons';
import { useRefetchOnChange } from '../flutics-ui';
import { ActivityForm, ContactForm, LinkContactForm } from '../components/crmForms';
import { useQuery } from '@flutics/sdk';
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
  const [form, setForm] = useState<'edit' | 'activity' | 'company' | null>(null);
  const close = () => setForm(null);
  const activityColumns = useActivityColumns(true);
  const row = detail.rows[0];

  const fallback = queryFallback(detail, 'Contato');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Contato não encontrado" description="Ele pode ter sido removido. Volte para a lista de contatos." />;

  return (
    <>
      <PageHeader
        back={{ to: '/contatos', label: 'Contatos' }}
        title={row.full_name}
        subtitle={row.job_title ?? undefined}
        extra={
          <>
            <Button icon={<EditOutlined />} onClick={() => setForm('edit')}>
              Editar
            </Button>
            <Button icon={<ScheduleOutlined />} onClick={() => setForm('activity')}>
              Nova atividade
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm('company')}>
              Vincular empresa
            </Button>
          </>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 2fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          {/* account_contacts: the same person can hold different roles at several companies. */}
          <RelatedPanel title="Empresas" query={companies} rowKey={accountContactKey} columns={roleColumns('account')} empty="Nenhuma empresa vinculada." />
          <RelatedPanel title="Oportunidades" query={opps} columns={opportunityColumns(true)} empty="Nenhuma oportunidade com este contato." />
          <RelatedPanel title="Atividades" query={activities} columns={activityColumns} empty="Nenhuma atividade registrada." />
        </div>
        <Panel title="Dados" style={{ order: mobile ? -1 : 0 }}>
          <div style={{ display: 'grid', gap: 14 }}>
            <Field label="E-mail">{text(row.email)}</Field>
            <Field label="Telefone">{text(row.phone)}</Field>
            <Field label="WhatsApp">{text(row.whatsapp)}</Field>
            <Field label="Instagram">{formatInstagram(row.instagram_handle)}</Field>
            <Field label="Aceita marketing">{row.marketing_opt_in ? 'Sim' : 'Não'}</Field>
            <Field label="Responsável">{text(row.owner_name)}</Field>
          </div>
        </Panel>
      </div>
      <ContactForm open={form === 'edit'} record={row} onClose={close} />
      <ActivityForm open={form === 'activity'} contactId={contactId} onClose={close} />
      <LinkContactForm open={form === 'company'} contactId={contactId} onClose={close} />
    </>
  );
}
