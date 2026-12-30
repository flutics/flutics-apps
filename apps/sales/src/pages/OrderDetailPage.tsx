import { t } from '../i18n';
import { useState } from 'react';
import { Alert, Button, Dropdown, Popconfirm, Table, Timeline, Typography, theme } from 'antd';
import type { MenuProps } from 'antd';
import { CheckOutlined, DeleteOutlined, EditOutlined, ExportOutlined, MailOutlined, MoreOutlined, PrinterOutlined, RightOutlined } from '@ant-design/icons';
import { Link, action, navigateApp, toast, useQuery } from '@flutics/sdk';
import { openApp, useRefetchOnChange, useRun } from '../flutics-ui';
import { reserveOrder, shortQtyByLine, waitForReservation } from '../domain/reservation';
import { LinesTable, type DocLine } from '../components/LinesTable';
import { OrderPaymentPanel } from '../components/OrderPaymentPanel';
import { OrderForm } from '../components/orderForms';
import { ReservationChip } from '../components/ReservationChip';
import { StageChip } from '../components/StageChip';
import { EmailLog, type EmailRow } from '../components/EmailLog';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, queryFallback, tabular } from '../components/ui';
import { formatMinor } from '../utils/formatMoney';
import { orderEmailSummary } from '../utils/orderEmail';
import { EVENT_LABEL, ORDER_STATUS_LABEL, ORDER_STATUS_TONE, formatDatePt, formatDateTimeShort, formatQty } from '../utils/labels';

type OrderLine = DocLine & { delivered_qty: number };
type EventRow = { id: string; kind: string; at: string; by_name: string | null };
type AvailRow = { order_line_id: string; item_id: string; item_name: string; sku: string; qty_required: number; available: number; reserved: number; short_qty: number };

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const { token } = theme.useToken();
  const header = useQuery<Record<string, unknown>>('order_detail', { order_id: orderId });
  const lines = useQuery<OrderLine>('order_lines', { order_id: orderId });
  const events = useQuery<EventRow>('order_events_list', { order_id: orderId });
  const availability = useQuery<AvailRow>('order_availability', { order_id: orderId });
  const lineStatus = useQuery<{ line_id: string; stage: string }>('line_status', { order_id: orderId });
  const recipient = useQuery<{ email: string; full_name: string }>('order_email_to', { order_id: orderId });
  const emails = useQuery<EmailRow>('order_emails_list', { order_id: orderId });
  useRefetchOnChange(header, lines, events, availability, lineStatus, recipient, emails);
  const [editing, setEditing] = useState(false);
  const { runTask, busy } = useRun();
  const row = header.rows[0];

  const fallback = queryFallback(header, t('Order'));
  if (fallback) return fallback;
  if (!row) return <EmptyState title={t('Order not found')} description={t('It may have been removed.')} action={{ label: t('View orders'), onClick: () => navigateApp('/') }} />;

  const currency = String(row.currency ?? 'BRL');
  const status = String(row.status);
  const reservation = String(row.reservation_state);
  const draft = status === 'draft';
  const canSend = !draft && status !== 'cancelled';
  const canBill = ['confirmed', 'in_fulfillment', 'shipped', 'delivered'].includes(status);
  const open = !['delivered', 'closed', 'cancelled'].includes(status);
  const stages = new Map(lineStatus.rows.map((r) => [r.line_id, r.stage]));
  const short = availability.rows.some((r) => Number(r.short_qty) > 0);
  // shortcut: availability counts delivered units as unreserved, so lines with any delivery show no pill; subtract deliveries in order_availability to cover them.
  const shortByLine = shortQtyByLine(availability.rows);
  const firstShort = availability.rows.find((r) => Number(r.short_qty) > 0);

  const confirmAndReserve = () =>
    runTask('confirm', async () => {
      await action('confirm_order', { order_id: orderId });
      toast(t('Order confirmed'));
      toast(await waitForReservation(orderId, t('Reservation requested')));
    });
  const reserve = () => runTask('reserve', async () => toast(await reserveOrder(orderId)));
  const to = recipient.rows[0]?.email;
  const sendEmail = () =>
    runTask(
      'email',
      async () => {
        try {
          const summary = orderEmailSummary({ number: String(row.number), customer: String(row.trade_name ?? row.account_name), currency, total_minor: Number(row.total_minor) }, lines.rows);
          await action('email_order', { order_id: orderId, to_email: to, number: String(row.number), summary });
        } catch (err) {
          // The failed call rolled back, so record the failure with a second call.
          await action('log_order_email_failure', { order_id: orderId, to_email: to, detail: (err instanceof Error ? err.message : String(err)).slice(0, 400) }).catch(() => undefined);
          throw err;
        }
      },
      t('Email in the sending queue'),
    );
  const cancel = () => runTask('cancel', async () => action('cancel_order', { order_id: orderId }), t('Order cancelled'));
  const remove = async () => {
    if (await runTask('delete_order', async () => action('delete_order', { order_id: orderId }), t('Order deleted'))) navigateApp('/');
  };

  const moreMenu: MenuProps['items'] = [
    { key: 'print', icon: <PrinterOutlined />, label: t('Print/PDF'), onClick: () => window.print() },
    ...(canSend && to
      ? [{ key: 'email', icon: <MailOutlined />, label: t('Send by email'), disabled: !!busy, onClick: sendEmail }]
      : []),
    ...(open
      ? [
          { type: 'divider' as const },
          {
            key: 'cancel',
            danger: true,
            label: t('Cancel order'),
            disabled: !!busy,
            onClick: () => {
              void cancel();
            },
          },
        ]
      : []),
  ];

  return (
    <>
      <PageHeader
        back={{ to: '/', label: t('Orders') }}
        title={String(row.number)}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <Pill tone={ORDER_STATUS_TONE[status]}>{ORDER_STATUS_LABEL[status] ?? status}</Pill>
            {!draft && <ReservationChip state={reservation} />}
            <Link to={`/empresas/${row.account_id}`}>{String(row.trade_name ?? row.account_name)}</Link>
          </span>
        }
        extra={
          <>
            {draft && (
              <>
                <Button icon={<EditOutlined />} onClick={() => setEditing(true)}>
                  {t('Edit')}
                </Button>
                <Popconfirm
                  title={t('Delete this order?')}
                  description={t('The draft and its items will be removed.')}
                  okText={t('Delete')}
                  okButtonProps={{ danger: true }}
                  cancelText={t('Back')}
                  onConfirm={remove}
                >
                  <Button danger icon={<DeleteOutlined />} loading={busy === 'delete_order'} disabled={!!busy}>
                    {t('Delete')}
                  </Button>
                </Popconfirm>
                <Popconfirm title={t('Confirm the order?')} description={t('Items are locked and inventory is reserved.')} okText={t('Confirm')} cancelText={t('Back')} onConfirm={confirmAndReserve}>
                  <Button type="primary" icon={<CheckOutlined />} loading={busy === 'confirm'} disabled={!!busy || !lines.rows.length}>
                    {t('Confirm order')}
                  </Button>
                </Popconfirm>
              </>
            )}
            {!draft && (
              <>
                {['confirmed', 'in_fulfillment'].includes(status) && reservation !== 'full' && (
                  <Button type="primary" loading={busy === 'reserve'} disabled={!!busy} onClick={reserve}>
                    {t('Reserve stock')}
                  </Button>
                )}
                {canBill && (
                  <Button icon={<ExportOutlined />} onClick={() => openApp('billing', `/pedidos/${orderId}/faturar`)}>
                    {t('Invoice')} ↗
                  </Button>
                )}
                <Dropdown menu={{ items: moreMenu }} trigger={['click']}>
                  <Button icon={<MoreOutlined />} aria-label={t('More actions')} data-testid="print-btn" />
                </Dropdown>
              </>
            )}
          </>
        }
      />
      <div style={{ display: 'grid', gap: 16 }}>
        <Panel>
          <StatGrid min={150}>
            <Field label={t('Customer')}>{String(row.trade_name ?? row.account_name)}</Field>
            <Field label="Total">{formatMinor(Number(row.total_minor), currency)}</Field>
            <Field label={t('Promised delivery')}>{formatDatePt(row.promised_date as string)}</Field>
            <Field label={t('Contact')}>{String(row.contact_name ?? '—')}</Field>
            <Field label={t('Confirmed in')}>{formatDatePt(row.confirmed_at as string)}</Field>
          </StatGrid>
          {!!row.notes && (
            <Typography.Paragraph type="secondary" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
              {String(row.notes)}
            </Typography.Paragraph>
          )}
        </Panel>

        <div className="no-print" style={{ minWidth: 0 }}>
          <OrderPaymentPanel orderId={orderId} currency={currency} status={status} />
        </div>

        <LinesTable<OrderLine>
          kind="order"
          parentId={orderId}
          lines={lines.rows}
          loading={lines.loading}
          currency={currency}
          editable={draft}
          mobileCard={
            draft
              ? undefined
              : (l) => (
                  <div className="inv-rowcard" style={{ padding: '12px 14px', borderRadius: 12, border: `1px solid ${token.colorBorderSecondary}` }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                      <span style={{ fontWeight: 600, minWidth: 0 }}>{l.product_name ?? l.product_code}</span>
                      <StageChip stage={stages.get(l.id)} />
                    </div>
                    <div style={{ fontSize: 12, color: token.colorTextSecondary, marginTop: 4 }}>{l.product_code}</div>
                    <div style={{ marginTop: 8, fontSize: 13, whiteSpace: 'nowrap' }}>
                      Qtd {formatQty(Number(l.qty), l.uom)} · {formatMinor(l.line_total_minor, currency)}
                    </div>
                    {open && !Number(l.delivered_qty) && shortByLine.get(l.id) ? (
                      <div style={{ marginTop: 6 }}>
                        <Pill tone="danger">Falta material</Pill>
                      </div>
                    ) : null}
                  </div>
                )
          }
          productLink={
            draft
              ? undefined
              : (l, label) => (
                  <Link to={`/pedidos/${orderId}/itens/${l.id}`} style={{ display: 'flex', alignItems: 'center', gap: 8, color: token.colorText }}>
                    <span>{label}</span>
                    <RightOutlined style={{ fontSize: 11, color: token.colorTextTertiary }} />
                  </Link>
                )
          }
          extraColumns={
            draft
              ? []
              : [
                  { className: 'no-print', title: t('Delivered'), dataIndex: 'delivered_qty', align: 'right', render: (v, l) => <span style={tabular}>{formatQty(Number(v), l.uom)}</span> },
                  { className: 'no-print', title: t('Stage'), key: 'stage', render: (_, l) => <StageChip stage={stages.get(l.id)} /> },
                  { className: 'no-print', title: t('Inventory'), key: 'short', render: (_, l) => (open && !Number(l.delivered_qty) && shortByLine.get(l.id) ? <Pill tone="danger">{t('Lack of material')}</Pill> : null) },
                ]
          }
        />

        <section className="print-only" style={{ marginTop: 16, textAlign: 'right', fontSize: 14 }}>
          <div>{t('Subtotal')} {formatMinor(Number(row.subtotal_minor ?? row.total_minor), currency)}</div>
          {Number(row.discount_minor) > 0 && <div>{t('Discount')} −{formatMinor(Number(row.discount_minor), currency)}</div>}
          {Number(row.tax_minor) > 0 && <div>{t('Taxes')} {formatMinor(Number(row.tax_minor), currency)}</div>}
          <div style={{ fontWeight: 650, fontSize: 16 }}>{t('Total')} {formatMinor(Number(row.total_minor), currency)}</div>
        </section>

        {!draft && (
          <div className="no-print" style={{ minWidth: 0 }}>
            <Panel title={t('Materials and reserve')} padded={false} style={{ overflow: 'hidden' }}>
              {short && open && (
                <Alert
                  banner
                  type="warning"
                  message={t('Materials are missing. Receive in Stock and reserve again.')}
                  action={
                    firstShort?.sku ? (
                      <Button type="link" size="small" icon={<ExportOutlined />} onClick={() => openApp('inventory', `/item/${encodeURIComponent(firstShort.sku)}`)}>
                        {t('Open in Stock ↗')}
                      </Button>
                    ) : undefined
                  }
                />
              )}
              <Table<AvailRow>
                rowKey={(r) => `${r.order_line_id}-${r.item_id}`}
                dataSource={availability.rows}
                loading={availability.loading}
                pagination={false}
                scroll={{ x: 640 }}
                locale={{ emptyText: availability.error ? t('Unable to consult Stock.') : t('No material requirements.') }}
                columns={[
                  { title: 'Material', key: 'item', render: (_, r) => `${r.sku ?? ''} ${r.item_name ?? ''}` },
                  { title: t('Required'), dataIndex: 'qty_required', align: 'right', render: (v) => <span style={tabular}>{formatQty(Number(v))}</span> },
                  { title: t('Reserved'), dataIndex: 'reserved', align: 'right', render: (v) => <span style={tabular}>{formatQty(Number(v))}</span> },
                  { title: t('Available'), dataIndex: 'available', align: 'right', render: (v) => <span style={tabular}>{formatQty(Number(v))}</span> },
                  { title: t('Missing'), dataIndex: 'short_qty', align: 'right', render: (v) => <span style={{ ...tabular, color: Number(v) > 0 ? token.colorError : undefined }}>{formatQty(Number(v))}</span> },
                ]}
              />
            </Panel>
          </div>
        )}

        {emails.rows.length > 0 && (
          <div className="no-print" style={{ minWidth: 0 }}>
            <Panel title={t('Customer emails')} padded={false} style={{ overflow: 'hidden' }}>
              <EmailLog rows={emails.rows} />
            </Panel>
          </div>
        )}

        {events.rows.length > 0 && (
          <div className="no-print" style={{ minWidth: 0 }}>
            <Panel title={t('History')}>
              <Timeline
                style={{ marginBottom: -24 }}
                items={events.rows.map((e) => ({
                  children: (
                    <>
                      <b style={{ fontWeight: 600 }}>{EVENT_LABEL[e.kind] ?? e.kind}</b>
                      <div style={{ fontSize: 12, color: token.colorTextSecondary }}>{[formatDateTimeShort(e.at), e.by_name].filter(Boolean).join(', ')}</div>
                    </>
                  ),
                }))}
              />
            </Panel>
          </div>
        )}
      </div>
      <OrderForm open={editing} record={row} onClose={() => setEditing(false)} />
    </>
  );
}
