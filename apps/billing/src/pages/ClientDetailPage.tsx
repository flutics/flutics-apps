import { useState } from 'react';
import { Button, Typography } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { action, navigateApp, useQuery } from '@flutics/sdk';
import { InlineField, notifyChanged, openRecordTab, queryFallback, useRefetchOnChange } from '../flutics-ui';
import { ClientForm, InvoiceForm } from '../components/forms';
import { InvoiceTable, type InvoiceRow } from '../components/InvoiceTable';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';

export function ClientDetailPage({ clientId }: { clientId: string }) {
  const detail = useQuery<Record<string, string | null>>('client_detail', { client_id: clientId });
  const invoices = useQuery<InvoiceRow>('invoices_list', { client_id: clientId, limit: 200 });
  const receivables = useQuery<{ amount_minor: number; days_past: number }>('receivables_open', { client_id: clientId, limit: 500 });
  useRefetchOnChange(detail, invoices, receivables);
  const [form, setForm] = useState<'edit' | 'invoice' | null>(null);
  const c = detail.rows[0];

  const fallback = queryFallback(detail, 'Cliente');
  if (fallback) return fallback;
  if (!c) return <EmptyState title="Cliente não encontrado" description="Ele pode ter sido removido." action={{ label: 'Ver clientes', onClick: () => navigateApp('/clientes') }} />;

  // save_client requires the legal name on every call; other omitted fields keep their value.
  const save = (field: string) => async (value: unknown) => {
    await action('save_client', { id: clientId, legal_name: c.legal_name, [field]: value });
    notifyChanged();
  };
  const sum = (late?: boolean) => formatMinor(receivables.rows.filter((r) => !late || r.days_past > 0).reduce((s, r) => s + Number(r.amount_minor), 0), c.currency ?? 'BRL');
  return (
    <>
      <PageHeader
        back={{ to: '/clientes', label: 'Clientes' }}
        title={c.trade_name ?? c.legal_name ?? 'Cliente'}
        subtitle={<Pill tone={c.status === 'active' ? 'success' : 'neutral'}>{c.status === 'active' ? 'Ativo' : 'Inativo'}</Pill>}
        extra={
          <>
            <Button icon={<EditOutlined />} onClick={() => setForm('edit')}>
              Documento e moeda
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setForm('invoice')}>
              Nova fatura
            </Button>
          </>
        }
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel>
          <StatGrid min={160}>
            <Field label="Em aberto">{receivables.error ? '—' : sum()}</Field>
            <Field label="Vencido">{receivables.error ? '—' : sum(true)}</Field>
            <Field label="Razão social"><InlineField kind="text" label="Razão social" required maxLength={240} value={c.legal_name} onSave={save('legal_name')} /></Field>
            <Field label="Documento">{c.tax_id ?? '—'}</Field>
            <Field label="E-mail"><InlineField kind="text" label="E-mail" maxLength={320} value={c.email} onSave={save('email')} /></Field>
            <Field label="Telefone"><InlineField kind="text" label="Telefone" maxLength={40} value={c.phone} onSave={save('phone')} /></Field>
            <Field label="Pagamento"><InlineField kind="text" label="Pagamento" maxLength={120} value={c.payment_terms} onSave={save('payment_terms')} /></Field>
            {c.sales_account_id && (
              <Field label="Empresa em Vendas">
                <Typography.Link onClick={() => openRecordTab('sales', 'account', c.sales_account_id!)}>Abrir empresa</Typography.Link>
              </Field>
            )}
          </StatGrid>
          <Field label="Observações"><InlineField kind="text" multiline label="Observações" maxLength={4000} value={c.notes} onSave={save('notes')} /></Field>
        </Panel>
        <Panel title="Faturas" padded={false} style={{ overflow: 'hidden' }}>
          <InvoiceTable rows={invoices.rows} loading={invoices.loading} showClient={false} />
        </Panel>
      </div>
      <ClientForm open={form === 'edit'} record={c} onClose={() => setForm(null)} />
      <InvoiceForm open={form === 'invoice'} clientId={clientId} onClose={() => setForm(null)} />
    </>
  );
}
