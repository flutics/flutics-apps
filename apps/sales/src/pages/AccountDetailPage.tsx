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

  const fallback = queryFallback(detail, 'Empresa');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Empresa não encontrada" description="Ela pode ter sido removida. Volte para a lista de empresas." />;

  const status = row.status;
  // save_account requires the legal name on every call; other omitted fields keep their value.
  const save = (field: string) => async (value: unknown) => {
    await action('save_account', { id: row.id, legal_name: row.legal_name, [field]: value });
    notifyChanged();
  };
  return (
    <>
      <PageHeader
        back={{ to: '/empresas', label: 'Empresas' }}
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
              Documento e tabela de preços
            </Button>
            <Button icon={<ScheduleOutlined />} onClick={() => setForm('activity')}>
              Nova atividade
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm('opportunity')}>
              Nova oportunidade
            </Button>
          </>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 2fr) minmax(300px, 1fr)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <RelatedPanel title="Oportunidades" query={opps} columns={opportunityColumns(false)} empty="Nenhuma oportunidade com esta empresa." />
          <RelatedPanel
            title="Pedidos"
            query={orders}
            empty="Nenhum pedido desta empresa."
            columns={[
              { title: 'Pedido', dataIndex: 'number', render: (v: string, r) => <Link to={`/pedidos/${r.id}`}>{v}</Link> },
              { title: 'Status', dataIndex: 'status', render: (v: string) => ORDER_STATUS_LABEL[v] ?? v },
              { title: 'Entrega prometida', dataIndex: 'promised_date', render: (v: string | null) => formatDatePt(v) },
              { title: 'Total', dataIndex: 'total_minor', align: 'right', render: (v: number, r) => <span style={tabular}>{formatMinor(v, r.currency)}</span> },
            ]}
          />
          <RelatedPanel title="Atividades" query={activities} columns={activityColumns} empty="Nenhuma atividade registrada." />
        </div>
        <div style={{ display: 'grid', gap: 16, minWidth: 0, order: mobile ? -1 : 0 }}>
          <Panel title="Dados">
            <div style={{ display: 'grid', gap: 14 }}>
              <Field label="Razão social"><InlineField kind="text" label="Razão social" required maxLength={240} value={row.legal_name} onSave={save('legal_name')} /></Field>
              <Field label="Nome fantasia"><InlineField kind="text" label="Nome fantasia" maxLength={240} value={row.trade_name} onSave={save('trade_name')} /></Field>
              <Field label="Situação"><InlineField kind="select" label="Situação" value={row.status} options={options(ACCOUNT_STATUS_LABEL)} onSave={save('status')} /></Field>
              <Field label="Documento">{row.tax_id ? `${row.tax_id_type.toUpperCase()} ${row.tax_id}` : '—'}</Field>
              <Field label="Segmento"><InlineField kind="select" label="Segmento" value={row.segment} options={options(SEGMENT_LABEL)} onSave={save('segment')} /></Field>
              <Field label="Condições de pagamento"><InlineField kind="text" label="Condições de pagamento" maxLength={120} value={row.payment_terms} onSave={save('payment_terms')} /></Field>
              <Field label="Parcelamento padrão">{text(row.payment_term_name)}</Field>
              <Field label="Responsável">{text(row.owner_name)}</Field>
              <Field label="Observações"><InlineField kind="text" multiline label="Observações" maxLength={4000} value={row.notes ?? null} onSave={save('notes')} /></Field>
            </div>
          </Panel>
          <RelatedPanel
            narrow
            title="Contatos"
            query={contacts}
            rowKey={accountContactKey}
            columns={roleColumns('contact')}
            empty="Nenhum contato vinculado."
            extra={
              <Button size="small" onClick={() => setForm('contact')}>
                Vincular
              </Button>
            }
          />
          <RelatedPanel
            narrow
            title="Endereços"
            extra={
              <Button size="small" onClick={() => setForm('address')}>
                Adicionar
              </Button>
            }
            query={addresses}
            empty="Nenhum endereço cadastrado."
            columns={[
              {
                title: 'Endereço',
                dataIndex: 'line1',
                render: (v: string, r) => (
                  <>
                    <div style={{ fontSize: 12, color: 'inherit', opacity: 0.65 }}>{ADDRESS_KIND_LABEL[r.kind] ?? r.kind}{r.is_default ? ' · padrão' : ''}</div>
                    {[v, [r.city, r.region].filter(Boolean).join('/'), r.postal_code].filter(Boolean).join(', ')}
                    <div>
                      <Typography.Link
                        style={{ fontSize: 12 }}
                        onClick={() => {
                          setAddress(r);
                          setForm('address');
                        }}
                      >
                        Editar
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
