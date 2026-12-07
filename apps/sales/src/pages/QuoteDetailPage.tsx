import { useState } from 'react';
import { Alert, Button, DatePicker, Form, Input, Modal, Popconfirm, Select, Typography } from 'antd';
import { CheckOutlined, DownloadOutlined, EditOutlined, ReloadOutlined, SendOutlined } from '@ant-design/icons';
import { Link, action, navigateApp, query, toast, useQuery } from '@flutics/sdk';
import dayjs from 'dayjs';
import { useRefetchOnChange, useRun } from '../flutics-ui';
import { LinesTable, type DocLine } from '../components/LinesTable';
import { ActivityForm } from '../components/crmForms';
import { DemoNotice } from '../components/DemoNotice';
import { QuoteForm } from '../components/orderForms';
import { daysExpired, quoteStatus, todayIso } from '../domain/quoteExpiry';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, queryFallback } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';
import { saveQuoteHtml } from '../utils/quoteDocument';
import { LOST_REASON_LABEL, QUOTE_STATUS_LABEL, QUOTE_STATUS_TONE, formatDatePt, options } from '../utils/labels';

export function QuoteDetailPage({ quoteId }: { quoteId: string }) {
  const detail = useQuery<Record<string, unknown>>('quote_detail', { quote_id: quoteId });
  const lines = useQuery<DocLine>('quote_lines_list', { quote_id: quoteId });
  const settings = useQuery<{ quote_validity_days: number }>('get_settings');
  useRefetchOnChange(detail, lines);
  const [editing, setEditing] = useState(false);
  // Demo state: renewing, scheduling a follow-up and losing the deal change only this screen until the backend exists.
  const [renewTo, setRenewTo] = useState<dayjs.Dayjs | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [renewedUntil, setRenewedUntil] = useState<string | null>(null);
  const [followUp, setFollowUp] = useState(false);
  const [losing, setLosing] = useState(false);
  const [followUpState, setFollowUpState] = useState<'open' | 'kept' | 'lost'>('open');
  const [reason, setReason] = useState<string>();
  const { run, runTask, busy } = useRun();
  const row = detail.rows[0];

  const fallback = queryFallback(detail, 'Orçamento');
  if (fallback) return fallback;
  if (!row) return <EmptyState title="Orçamento não encontrado" description="Ele pode ter sido removido." action={{ label: 'Ver orçamentos', onClick: () => navigateApp('/orcamentos') }} />;

  const validUntil = renewedUntil ?? (row.valid_until as string | null);
  const status = String(row.status);
  const shown = quoteStatus(status, validUntil);
  const expired = shown === 'expired';
  const validityDays = settings.rows[0]?.quote_validity_days ?? 15;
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
            <Pill tone={QUOTE_STATUS_TONE[shown]}>{QUOTE_STATUS_LABEL[shown] ?? shown}</Pill>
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
      <div style={{ display: 'grid', gap: 16 }}>
        {expired && (
          <Alert
            type="warning"
            showIcon
            message={`Validade vencida em ${formatDatePt(validUntil)}, há ${daysExpired(validUntil!)} ${daysExpired(validUntil!) === 1 ? 'dia' : 'dias'}`}
            description="Os preços podem ter mudado. Renove a validade para o cliente poder aceitar."
          />
        )}
        {renewedUntil && !expired && <Alert type="success" showIcon message={`Validade renovada até ${formatDatePt(renewedUntil)}`} />}
        {status === 'declined' && followUpState === 'open' && (
          <Alert
            type="warning"
            showIcon
            message="Orçamento recusado. E agora?"
            description="O negócio continua aberto até alguém decidir. Combine um retorno com o cliente ou encerre o negócio com o motivo."
            action={
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <Button size="small" type="primary" onClick={() => setFollowUp(true)}>
                  Agendar retorno
                </Button>
                {!!row.opportunity_id && (
                  <Button size="small" danger onClick={() => setLosing(true)}>
                    Marcar negócio como perdido
                  </Button>
                )}
                <Button size="small" type="text" onClick={() => setFollowUpState('kept')}>
                  Manter aberto
                </Button>
              </div>
            }
          />
        )}
        {status === 'declined' && followUpState === 'lost' && <Alert type="success" showIcon message={`Negócio marcado como perdido: ${LOST_REASON_LABEL[reason ?? 'other']}`} />}
        {status === 'declined' && followUpState === 'open' && <DemoNotice>Agendar retorno abre o formulário de atividade. Marcar como perdido só muda esta tela por enquanto.</DemoNotice>}
        {expired && <DemoNotice>Renovar validade só muda esta tela por enquanto.</DemoNotice>}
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
      </div>
      <QuoteForm open={editing} record={row} onClose={() => setEditing(false)} />
      <ActivityForm open={followUp} onClose={() => setFollowUp(false)} accountId={row.account_id as string} />
      <Modal
        open={renewing}
        title="Renovar validade"
        okText="Renovar"
        cancelText="Voltar"
        okButtonProps={{ disabled: !renewTo }}
        onCancel={() => setRenewing(false)}
        onOk={() => {
          setRenewedUntil(renewTo!.format('YYYY-MM-DD'));
          setRenewing(false);
          toast('Validade renovada (demonstração)');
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
        okButtonProps={{ danger: true, disabled: !reason }}
        cancelText="Voltar"
        onCancel={() => setLosing(false)}
        onOk={() => {
          setFollowUpState('lost');
          setLosing(false);
          toast('Negócio marcado como perdido (demonstração)');
        }}
      >
        <Form layout="vertical">
          <Form.Item label="Motivo da perda" required>
            <Select value={reason} onChange={setReason} options={options(LOST_REASON_LABEL)} placeholder="Escolha o motivo" />
          </Form.Item>
          <Form.Item label="Detalhes">
            <Input.TextArea rows={3} maxLength={400} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
