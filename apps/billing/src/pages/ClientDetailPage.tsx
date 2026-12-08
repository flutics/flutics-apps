import { useState } from 'react';
import { Button, Typography } from 'antd';
import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import { navigateApp, useQuery } from '@flutics/sdk';
import { openRecordTab, queryFallback, useRefetchOnChange } from '../flutics-ui';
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
              Editar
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
            <Field label="Razão social">{c.legal_name}</Field>
            <Field label="Documento">{c.tax_id ?? '—'}</Field>
            <Field label="E-mail">{c.email ?? '—'}</Field>
            <Field label="Telefone">{c.phone ?? '—'}</Field>
            <Field label="Pagamento">{c.payment_terms ?? '—'}</Field>
            {c.sales_account_id && (
              <Field label="Empresa em Vendas">
                <Typography.Link onClick={() => openRecordTab('sales', 'account', c.sales_account_id!)}>Abrir empresa</Typography.Link>
              </Field>
            )}
          </StatGrid>
          {c.notes && (
            <Typography.Paragraph type="secondary" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
              {c.notes}
            </Typography.Paragraph>
          )}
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
