import { useState } from 'react';
import { Alert, Button, DatePicker, Form, Input, Modal, Popconfirm, Select, Typography } from 'antd';
import { CheckOutlined, CopyOutlined, DownloadOutlined, EditOutlined, PrinterOutlined, ReloadOutlined, SendOutlined } from '@ant-design/icons';
import { Link, action, navigateApp, query, toast, useQuery } from '@flutics/sdk';
import dayjs from 'dayjs';
import { useRefetchOnChange, useRun } from '../flutics-ui';
import { LinesTable, type DocLine } from '../components/LinesTable';
import { ActivityForm } from '../components/crmForms';
import { QuoteForm } from '../components/orderForms';
import { buildDuplicateQuoteLinePayload, buildDuplicateQuotePayload } from '../domain/duplicateQuote';
import { daysExpired, todayIso } from '../domain/quoteExpiry';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, queryFallback } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { formatMinor } from '../utils/formatMoney';
import { saveQuoteHtml } from '../utils/quoteDocument';
import { LOST_REASON_LABEL, QUOTE_STATUS_LABEL, QUOTE_STATUS_TONE, formatDatePt, options } from '../utils/labels';

export function QuoteDetailPage({ quoteId }: { quoteId: string }) {
  const mobile = useBreakpoint(767);
  const detail = useQuery<Record<string, unknown>>('quote_detail', { quote_id: quoteId });
  const lines = useQuery<DocLine>('quote_lines_list', { quote_id: quoteId });
  const settings = useQuery<{ quote_validity_days: number }>('get_settings');
  useRefetchOnChange(detail, lines);
  const [editing, setEditing] = useState(false);
  const [renewTo, setRenewTo] = useState<dayjs.Dayjs | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [followUp, setFollowUp] = useState(false);
  const [losing, setLosing] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [reason, setReason] = useState<string>();
  const [details, setDetails] = useState('');
  const { run, runTask, busy } = useRun();
  const row = detail.rows[0];

  const fallback = queryFallback(detail, 'Orçamento');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Orçamento não encontrado" description="Ele pode ter sido removido." action={{ label: 'Ver orçamentos', onClick: () => navigateApp('/orcamentos') }} />;

  const validUntil = row.valid_until as string | null;
  const status = String(row.status);
  // The server decides "expired" (sent and past its validity date), so every screen agrees.
  const expired = row.expired === true;
  const shown = expired ? 'expired' : status;
  const lost = row.opportunity_stage === 'lost';
  const validityDays = settings.rows[0]?.quote_validity_days ?? 15;
  const currency = String(row.currency ?? 'BRL');
  const accept = () =>
    runTask(
      'accept',
      async () => {
        await action('accept_quote', { quote_id: quoteId, client_ref: crypto.randomUUID() });
        const refreshed = await query<{ order_id: string | null; order_number: string | null }>('quote_detail', { quote_id: quoteId });
        const orderId = refreshed.rows[0]?.order_id;
        toast('Orçamento aceito. Pedido em rascunho criado.');
        navigateApp(orderId ? `/pedidos/${orderId}` : '/');
      },
    );
  const accountId = row.account_id as string | undefined;
  const duplicate = () =>
    runTask('duplicate_quote', async () => {
      if (!accountId) throw new Error('Empresa não encontrada neste orçamento.');
      const newId = crypto.randomUUID();
      await action(
        'save_quote',
        buildDuplicateQuotePayload(
          {
            account_id: accountId,
            contact_id: row.contact_id as string | null | undefined,
            payment_term_id: row.payment_term_id as string | null | undefined,
            notes: row.notes as string | null | undefined,
            currency: row.currency as string | null | undefined,
          },
          newId,
          validityDays,
        ),
      );
      for (const line of [...lines.rows].sort((a, b) => a.line_no - b.line_no)) {
        await action('save_quote_line', buildDuplicateQuoteLinePayload(line, newId, crypto.randomUUID()));
      }
      toast('Orçamento duplicado em rascunho');
      navigateApp(`/orcamentos/${newId}`);
    });

  return (
    <>
      <PageHeader
        back={{ to: '/orcamentos', label: 'Orçamentos' }}
        title={String(row.number)}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pill tone={QUOTE_STATUS_TONE[shown]}>{QUOTE_STATUS_LABEL[shown] ?? shown}</Pill>
            <Link to={`/empresas/${row.account_id}`}>{String(row.account_name)}</Link>
          </span>
        }
        extra={
          <>
            {row.order_id ? (
              <Button type="primary" onClick={() => navigateApp(`/pedidos/${row.order_id}`)}>
                Ver pedido {String(row.order_number)}
              </Button>
            ) : null}
            <Button data-testid="print-btn" icon={<PrinterOutlined />} onClick={() => window.print()}>
              Imprimir / PDF
            </Button>
            <Button
              icon={<DownloadOutlined />}
              disabled={!lines.rows.length}
              title={lines.rows.length ? undefined : 'Adicione ao menos um item'}
              onClick={() => void saveQuoteHtml({ number: String(row.number), account_name: String(row.account_name), contact_name: row.contact_name as string | null, valid_until: row.valid_until as string | null, currency, total_minor: Number(row.total_minor), notes: row.notes as string | null }, lines.rows)}
            >
              Baixar para imprimir
            </Button>
            <Button icon={<CopyOutlined />} loading={busy === 'duplicate_quote'} disabled={!!busy || !lines.rows.length || !accountId} onClick={duplicate}>
              Duplicar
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
                <Popconfirm
                  title="Revisar este orçamento?"
                  description="Cria um rascunho com os mesmos itens para você ajustar. O enviado fica guardado como histórico."
                  okText="Criar revisão"
                  cancelText="Voltar"
                  onConfirm={() => {
                    const newId = crypto.randomUUID();
                    return runTask('revise_quote', async () => {
                      await action('revise_quote', { quote_id: quoteId, new_id: newId });
                      toast('Revisão criada em rascunho');
                      navigateApp(`/orcamentos/${newId}`);
                    });
                  }}
                >
                  <Button loading={busy === 'revise_quote'}>Revisar</Button>
                </Popconfirm>
                <Popconfirm title="Marcar como recusado?" okText="Recusar" okButtonProps={{ danger: true }} cancelText="Voltar" onConfirm={() => run('decline_quote', { quote_id: quoteId }, 'Orçamento recusado')}>
                  <Button danger loading={busy === 'decline_quote'}>
                    Recusado
                  </Button>
                </Popconfirm>
                {expired ? (
                  <>
                    <Button icon={<CheckOutlined />} disabled title="Renove a validade antes de aceitar">
                      Aceitar e gerar pedido
                    </Button>
                    <Button
                      type="primary"
                      icon={<ReloadOutlined />}
                      onClick={() => {
                        setRenewTo(dayjs().add(validityDays, 'day'));
                        setRenewing(true);
                      }}
                    >
                      Renovar validade
                    </Button>
                  </>
                ) : (
                  <Popconfirm title="Aceitar e gerar o pedido?" okText="Gerar pedido" cancelText="Voltar" onConfirm={accept}>
                    <Button type="primary" icon={<CheckOutlined />} loading={busy === 'accept'}>
                      Aceitar e gerar pedido
                    </Button>
                  </Popconfirm>
                )}
              </>
            )}
          </>
        }
      />
      <div style={{ display: 'grid', gap: 16, width: '100%', minWidth: 0, maxWidth: '100%' }}>
        {expired && (
          <Alert
            className="no-print"
            type="warning"
            showIcon
            style={{ maxWidth: '100%' }}
            message={`Validade vencida em ${formatDatePt(validUntil)}, há ${daysExpired(validUntil!)} ${daysExpired(validUntil!) === 1 ? 'dia' : 'dias'}`}
            description="Os preços podem ter mudado. Renove a validade para o cliente poder aceitar."
          />
        )}
        {status === 'declined' && !lost && !dismissed && (
          <Alert
            className="no-print"
            type="warning"
            showIcon
            style={{ maxWidth: '100%' }}
            message="Orçamento recusado. E agora?"
            description={
              <>
                O negócio continua aberto até alguém decidir. Combine um retorno com o cliente ou encerre o negócio com o motivo.
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12, justifyContent: mobile ? 'flex-start' : 'flex-end' }}>
                  <Button size="small" type="primary" onClick={() => setFollowUp(true)}>
                    Agendar retorno
                  </Button>
                  {!!row.opportunity_id && (
                    <Button size="small" danger onClick={() => setLosing(true)}>
                      Marcar negócio como perdido
                    </Button>
                  )}
                  <Button size="small" type="text" onClick={() => setDismissed(true)}>
                    Manter aberto
                  </Button>
                </div>
              </>
            }
          />
        )}
        {status === 'declined' && lost && <Alert className="no-print" type="success" showIcon message="Negócio marcado como perdido" />}
        {status === 'revised' && !!row.revised_by_id && (
          <Alert className="no-print" type="info" showIcon message={<>Este orçamento foi revisado. A versão vigente é <Link to={`/orcamentos/${row.revised_by_id}`}>{String(row.revised_by_number)}</Link>.</>} />
        )}
        {!!row.revises_id && (
          <Alert className="no-print" type="info" showIcon message={<>Revisão do orçamento <Link to={`/orcamentos/${row.revises_id}`}>{String(row.revises_number)}</Link>.</>} />
        )}
        <Panel>
          <StatGrid min={150}>
            <Field label="Total">{formatMinor(Number(row.total_minor), currency)}</Field>
            <Field label="Válido até">{formatDatePt(validUntil)}</Field>
            <Field label="Contato">{String(row.contact_name ?? '—')}</Field>
          </StatGrid>
          {!!row.notes && (
            <Typography.Paragraph type="secondary" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
              {String(row.notes)}
            </Typography.Paragraph>
          )}
        </Panel>
        <LinesTable kind="quote" parentId={quoteId} lines={lines.rows} loading={lines.loading} currency={currency} editable={status === 'draft'} />
        <section className="print-only" style={{ marginTop: 16, textAlign: 'right', fontSize: 14 }}>
          <div>Subtotal {formatMinor(Number(row.subtotal_minor ?? row.total_minor), currency)}</div>
          {Number(row.discount_minor) > 0 && <div>Desconto −{formatMinor(Number(row.discount_minor), currency)}</div>}
          {Number(row.tax_minor) > 0 && <div>Impostos {formatMinor(Number(row.tax_minor), currency)}</div>}
          <div style={{ fontWeight: 650, fontSize: 16 }}>Total {formatMinor(Number(row.total_minor), currency)}</div>
        </section>
      </div>
      <QuoteForm open={editing} record={row} onClose={() => setEditing(false)} />
      <ActivityForm open={followUp} onClose={() => setFollowUp(false)} accountId={row.account_id as string} />
      <Modal
        open={renewing}
        title="Renovar validade"
        okText="Renovar"
        cancelText="Voltar"
        okButtonProps={{ disabled: !renewTo, loading: busy === 'renew_quote' }}
        onCancel={() => setRenewing(false)}
        onOk={async () => {
          if (await run('renew_quote', { quote_id: quoteId, valid_until: renewTo!.format('YYYY-MM-DD') }, 'Validade renovada')) setRenewing(false);
        }}
      >
        <Typography.Paragraph type="secondary">O orçamento volta a poder ser aceito até a nova data. Confira os preços antes de renovar.</Typography.Paragraph>
        <Form layout="vertical">
          <Form.Item label="Nova validade" required>
            <DatePicker value={renewTo} onChange={setRenewTo} format="DD/MM/YYYY" style={{ width: '100%' }} disabledDate={(d) => d.format('YYYY-MM-DD') < todayIso()} />
          </Form.Item>
        </Form>
      </Modal>
      <Modal
        open={losing}
        title="Marcar negócio como perdido"
        okText="Marcar como perdido"
        okButtonProps={{ danger: true, disabled: !reason, loading: busy === 'move_opportunity' }}
        cancelText="Voltar"
        onCancel={() => setLosing(false)}
        onOk={async () => {
          const lostReason = [LOST_REASON_LABEL[reason!], details.trim()].filter(Boolean).join(': ').slice(0, 400);
          if (await run('move_opportunity', { id: row.opportunity_id, stage: 'lost', lost_reason: lostReason }, 'Negócio marcado como perdido')) setLosing(false);
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Motivo da perda" required>
            <Select value={reason} onChange={setReason} options={options(LOST_REASON_LABEL)} placeholder="Escolha o motivo" />
          </Form.Item>
          <Form.Item label="Detalhes">
            <Input.TextArea rows={3} maxLength={300} value={details} onChange={(e) => setDetails(e.target.value)} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
