import { useState } from 'react';
import { Button, Popconfirm, Typography } from 'antd';
import { CheckOutlined, DownloadOutlined, EditOutlined, SendOutlined } from '@ant-design/icons';
import { Link, action, navigateApp, query, toast, useQuery } from '@flutics/sdk';
import dayjs from 'dayjs';
import { useRefetchOnChange, useRun } from '../flutics-ui';
import { LinesTable, type DocLine } from '../components/LinesTable';
import { QuoteForm } from '../components/orderForms';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, queryFallback } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';
import { saveQuoteHtml } from '../utils/quoteDocument';
import { QUOTE_STATUS_LABEL, QUOTE_STATUS_TONE, formatDatePt } from '../utils/labels';

export function QuoteDetailPage({ quoteId }: { quoteId: string }) {
  const detail = useQuery<Record<string, unknown>>('quote_detail', { quote_id: quoteId });
  const lines = useQuery<DocLine>('quote_lines_list', { quote_id: quoteId });
  const settings = useQuery<{ quote_validity_days: number }>('get_settings');
  useRefetchOnChange(detail, lines);
  const [editing, setEditing] = useState(false);
  const { run, runTask, busy } = useRun();
  const row = detail.rows[0];

  const fallback = queryFallback(detail, 'Orçamento');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Orçamento não encontrado" description="Ele pode ter sido removido." action={{ label: 'Ver orçamentos', onClick: () => navigateApp('/orcamentos') }} />;

  const status = String(row.status);
  const currency = String(row.currency ?? 'BRL');
  const accept = () =>
    runTask(
      'accept',
      async () => {
        await action('accept_quote', { quote_id: quoteId, client_ref: crypto.randomUUID() });
        const orders = await query<{ id: string; quote_id: string | null }>('orders_list', { account_id: row.account_id, status: 'draft', limit: 200 });
        const order = orders.rows.find((o) => o.quote_id === quoteId);
        toast('Orçamento aceito. Pedido em rascunho criado.');
        navigateApp(order ? `/pedidos/${order.id}` : '/');
      },
    );

  return (
    <>
      <PageHeader
        back={{ to: '/orcamentos', label: 'Orçamentos' }}
        title={String(row.number)}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pill tone={QUOTE_STATUS_TONE[status]}>{QUOTE_STATUS_LABEL[status] ?? status}</Pill>
            <Link to={`/empresas/${row.account_id}`}>{String(row.account_name)}</Link>
          </span>
        }
        extra={
          <>
            <Button
              icon={<DownloadOutlined />}
              disabled={!lines.rows.length}
              title={lines.rows.length ? undefined : 'Adicione ao menos um item'}
              onClick={() => void saveQuoteHtml({ number: String(row.number), account_name: String(row.account_name), contact_name: row.contact_name as string | null, valid_until: row.valid_until as string | null, currency, total_minor: Number(row.total_minor), notes: row.notes as string | null }, lines.rows)}
            >
              Baixar para imprimir
            </Button>
            {status === 'draft' && (
              <>
                <Button icon={<EditOutlined />} onClick={() => setEditing(true)}>
                  Editar
                </Button>
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  loading={busy === 'send_quote'}
                  disabled={!lines.rows.length}
                  title={lines.rows.length ? undefined : 'Adicione ao menos um item'}
                  onClick={() =>
                    run(
                      'send_quote',
                      { quote_id: quoteId, valid_until: row.valid_until ?? dayjs().add(settings.rows[0]?.quote_validity_days ?? 15, 'day').format('YYYY-MM-DD') },
                      'Orçamento marcado como enviado',
                    )
                  }
                >
                  Marcar como enviado
                </Button>
              </>
            )}
            {status === 'sent' && (
              <>
                <Popconfirm title="Marcar como recusado?" okText="Recusar" okButtonProps={{ danger: true }} cancelText="Voltar" onConfirm={() => run('decline_quote', { quote_id: quoteId }, 'Orçamento recusado')}>
                  <Button danger loading={busy === 'decline_quote'}>
                    Recusado
                  </Button>
                </Popconfirm>
                <Popconfirm title="Aceitar e gerar o pedido?" okText="Gerar pedido" cancelText="Voltar" onConfirm={accept}>
                  <Button type="primary" icon={<CheckOutlined />} loading={busy === 'accept'}>
                    Aceitar e gerar pedido
                  </Button>
                </Popconfirm>
              </>
            )}
          </>
        }
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel>
          <StatGrid min={150}>
            <Field label="Total">{formatMinor(Number(row.total_minor), currency)}</Field>
            <Field label="Válido até">{formatDatePt(row.valid_until as string)}</Field>
            <Field label="Contato">{String(row.contact_name ?? '—')}</Field>
          </StatGrid>
          {!!row.notes && (
            <Typography.Paragraph type="secondary" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
              {String(row.notes)}
            </Typography.Paragraph>
          )}
        </Panel>
        <LinesTable kind="quote" parentId={quoteId} lines={lines.rows} loading={lines.loading} currency={currency} editable={status === 'draft'} />
      </div>
      <QuoteForm open={editing} record={row} onClose={() => setEditing(false)} />
    </>
  );
}
