import { t } from '../i18n';
import { currentLocale } from '../flutics-ui';
import { useState } from 'react';
import { Alert, Button, Dropdown, Modal, Table, Tooltip, Typography } from 'antd';
import type { MenuProps } from 'antd';
import { BellOutlined, CopyOutlined, DollarOutlined, FileTextOutlined, MailOutlined, MoreOutlined, PrinterOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { DownloadPdf, Link, action, navigateApp, useQuery } from '@flutics/sdk';
import { InlineField, notifyChanged, openApp, openRecordTab, queryFallback, useRefetchOnChange, useRun } from '../flutics-ui';
import { EmailLog, type EmailRow } from '../components/EmailLog';
import { InvoiceForm, PaymentForm } from '../components/forms';
import { InstallmentStatusChip, InvoiceStatusChip } from '../components/InvoiceStatusChip';
import { PaymentsTable, type PayRow } from '../components/PaymentsTable';
import { EmptyState, Field, PageHeader, Panel, Pill, StatGrid, tabular } from '../components/ui';
import { NewCreditDrawer } from './CreditNotesPage';
import { formatMinor } from '../utils/formatMoney';
import { invoiceEmailSendFailure, invoiceEmailSummary } from '../utils/invoiceEmail';
import { formatDatePt } from '../utils/labels';
import { canRemind, daysOverdue, firstOverdueInstallment, formatDueDatePtBr, formatReminderDate } from '../utils/overdueReminder';
import { buildPixPayload } from '../utils/pix';
import { invoiceLinesToFormItems } from '../utils/invoiceDuplicateForm';
import { saveCarneHtml, saveInstallmentHtml, saveInvoiceHtml, type DocCompany, type DocInstallment, type DocLine, type InvoiceDoc } from '../utils/invoiceDocument';

type Inv = {
  id: string;
  number: string;
  status: string;
  currency: string;
  total_minor: number;
  issued_at: string | null;
  client_id: string;
  client_name: string;
  client_country: string;
  tax_id: string | null;
  tax_id_type: string | null;
  sales_order_id: string | null;
  sales_order_number: string | null;
  order_cancelled_at: string | null;
  pix_copy_paste: string | null;
  boleto_linha_digitavel: string | null;
  subtotal_minor: number | null;
  tax_minor: number | null;
  discount_minor: number | null;
  notes: string | null;
  client_email: string | null;
  client_phone: string | null;
  last_reminded_at: string | null;
  reminder_count: number | null;
};
type Line = { id: string; line_no: number; product_code: string | null; description: string | null; qty: number; unit_price_minor: number; line_total_minor: number; sales_order_line_id: string | null; sales_order_id: string | null };
type Inst = { id: string; seq: number; due_date: string; amount_minor: number; open_minor: number; status: string };
type Company = DocCompany & { currency: string; locale: string };
type CreditRow = { id: string; number: string; status: string; reason: string; amount_minor: number; issued_on: string | null };

export function InvoiceDetailPage({ invoiceId }: { invoiceId: string }) {
  const detail = useQuery<Inv>('invoice_detail', { invoice_id: invoiceId });
  const lines = useQuery<Line>('invoice_lines_list', { invoice_id: invoiceId });
  const installments = useQuery<Inst>('installments_list', { invoice_id: invoiceId });
  const payments = useQuery<PayRow>('payments_list', { invoice_id: invoiceId, limit: 200 });
  const settings = useQuery<Company>('get_settings');
  const emails = useQuery<EmailRow>('invoice_emails_list', { invoice_id: invoiceId });
  const credits = useQuery<CreditRow>('invoice_credits_list', { invoice_id: invoiceId });
  useRefetchOnChange(detail, lines, installments, payments, settings, emails, credits);
  const [paying, setPaying] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [crediting, setCrediting] = useState(false);
  const [modal, modalCtx] = Modal.useModal();
  const { run, runTask, busy } = useRun();
  const inv = detail.rows[0];

  const fallback = queryFallback(detail, t('Invoice'));
  if (fallback) return fallback;
  if (!inv) return <EmptyState title={t('Invoice not found')} description={t('It may have been removed.')} action={{ label: t('View invoices'), onClick: () => navigateApp('/faturas') }} />;

  const paid = payments.rows.reduce((s, p) => s + Number(p.amount_minor), 0);
  const creditMinor = credits.rows.filter((c) => c.status === 'issued').reduce((s, c) => s + Number(c.amount_minor), 0);
  const canCredit = ['issued', 'partial', 'paid'].includes(inv.status);
  const anyOpenInstallment = installments.rows.some((i) => i.status === 'open' || i.status === 'overdue');
  const openFromInstallments = installments.rows.reduce((s, i) => s + (i.status === 'void' ? 0 : Number(i.open_minor ?? 0)), 0);
  // open_minor already nets payments and credit notes; fall back to the total when the query is missing.
  const balance = inv.status === 'void' || (inv.order_cancelled_at && !anyOpenInstallment) ? 0 : installments.rows.length ? openFromInstallments : Math.max(0, Number(inv.total_minor) - paid - creditMinor);
  const open = ['issued', 'partial'].includes(inv.status) && anyOpenInstallment;
  const next = installments.rows.find((i) => i.status === 'open' || i.status === 'overdue');
  const suggested = next ? Math.min(balance, Number(next.open_minor ?? next.amount_minor)) : balance;
  const brazil = (inv.client_country ?? 'BR') === 'BR';
  const canSend = inv.status !== 'draft' && inv.status !== 'void';
  const money = (v: number) => formatMinor(v, inv.currency);
  const company: Company = settings.rows[0] ?? { currency: inv.currency, locale: 'pt-BR' };
  const issuerName = (company.trade_name || company.legal_name)?.trim() || '';
  const issuerTaxId = company.tax_id?.trim();
  const issuerCityState = [company.city?.trim(), company.state?.trim()].filter(Boolean).join('/');
  const issuerCityStateZip = [issuerCityState, company.zip?.trim()].filter(Boolean).join(' ');
  const issuerAddress = [company.address_line?.trim(), issuerCityStateZip].filter(Boolean).join(', ');
  const issuerContact = [company.phone?.trim(), company.email?.trim()].filter(Boolean).join(' · ');
  const docInstallments: DocInstallment[] = installments.rows.map((i) => ({ seq: i.seq, due_date: i.due_date, amount_minor: i.amount_minor, open_minor: i.open_minor, status: i.status }));
  const docLines: DocLine[] = lines.rows.map((l) => ({ ...l }));
  const doc: InvoiceDoc = {
    number: inv.number,
    currency: inv.currency,
    issued_at: inv.issued_at,
    subtotal_minor: inv.subtotal_minor,
    tax_minor: inv.tax_minor,
    discount_minor: inv.discount_minor,
    total_minor: inv.total_minor,
    balance_minor: inv.status === 'void' ? 0 : balance,
    notes: inv.notes,
    client_name: inv.client_name,
    client_tax_id: inv.tax_id,
    client_tax_id_type: inv.tax_id_type,
    client_email: inv.client_email,
    client_phone: inv.client_phone,
    lines: docLines,
    installments: docInstallments,
    boleto_linha_digitavel: inv.boleto_linha_digitavel,
    pix_copy_paste: inv.pix_copy_paste,
  };
  const generatedPix =
    open && brazil && inv.currency === 'BRL' && company.pix_key && balance > 0
      ? buildPixPayload({ key: company.pix_key, merchantName: company.trade_name || company.legal_name, merchantCity: company.city, amountMinor: balance })
      : null;
  const pixCode = generatedPix ?? (open && brazil ? inv.pix_copy_paste : null);
  const carneRows = docInstallments.filter((i) => i.status === 'open' || i.status === 'overdue');
  const to = inv.client_email?.trim() || null;
  const overdueInst = firstOverdueInstallment(installments.rows);
  const remindEligibility = canRemind({
    status: inv.status,
    clientEmail: inv.client_email,
    lastRemindedAt: inv.last_reminded_at,
    installments: installments.rows,
    hasPositiveBalance: balance > 0,
  });
  const showReminder = open && !!overdueInst;
  const sendEmail = () =>
    runTask(
      'email',
      async () => {
        try {
          const summary = invoiceEmailSummary({ number: inv.number, client_name: inv.client_name, currency: inv.currency, total_minor: Number(inv.total_minor), balance_minor: Number(doc.balance_minor ?? 0) }, lines.rows);
          await action('email_invoice', { invoice_id: inv.id, to_email: to, number: inv.number, summary });
        } catch (err) {
          const mapped = invoiceEmailSendFailure(err);
          if (mapped.logFailure) {
            // The failed call rolled back, so record the failure with a second call.
            await action('log_invoice_email_failure', { invoice_id: inv.id, to_email: to, detail: mapped.message.slice(0, 400) }).catch(() => undefined);
          }
          throw new Error(mapped.message);
        }
      },
      t('Email in the sending queue'),
    );
  const sendOverdueReminder = () => {
    if (!to || !overdueInst) return;
    const dueLabel = formatDueDatePtBr(overdueInst.due_date);
    const balanceLabel = money(balance);
    modal.confirm({
      title: t('Send payment reminder?'),
      content: (
        <div>
          <div>
            {t('For:')} <Typography.Text strong>{to}</Typography.Text>
          </div>
          <div>
            {t('Open balance:')} <Typography.Text strong>{balanceLabel}</Typography.Text>
          </div>
        </div>
      ),
      okText: t('Send reminder'),
      cancelText: t('Back'),
      onOk: () =>
        runTask(
          'reminder',
          async () => {
            try {
              await action('send_overdue_reminder', {
                invoice_id: inv.id,
                to_email: to,
                number: inv.number,
                due_date: dueLabel,
                days_overdue: daysOverdue(overdueInst.due_date),
                balance: balanceLabel,
              });
            } catch (err) {
              const mapped = invoiceEmailSendFailure(err);
              if (mapped.logFailure) {
                await action('log_invoice_email_failure', { invoice_id: inv.id, to_email: to, detail: mapped.message.slice(0, 400) }).catch(() => undefined);
              }
              throw new Error(mapped.message);
            }
          },
          t('Reminder sent'),
        ),
    });
  };
  const saveBoleto = async (value: string | null) => {
    await action('set_invoice_payment_details', { invoice_id: inv.id, boleto_linha_digitavel: value ?? '' });
    notifyChanged();
  };

  const moreItems: MenuProps['items'] = [
    { key: 'html', icon: <PrinterOutlined />, label: t('Download invoice'), onClick: () => saveInvoiceHtml(company, doc) },
    ...(canSend ? [{ key: 'pdf', label: t('Download PDF') }] : []),
    ...(canSend
      ? [
          {
            key: 'email',
            icon: <MailOutlined />,
            label: t('Send by email'),
            disabled: !!busy || !to,
            onClick: sendEmail,
          },
        ]
      : []),
    ...(carneRows.length > 0 ? [{ key: 'carne', icon: <PrinterOutlined />, label: t('Payment book'), onClick: () => saveCarneHtml(company, doc, carneRows) }] : []),
    ...(inv.status !== 'void'
      ? [
          {
            key: 'void',
            danger: true,
            label: t('Cancel invoice'),
            disabled: paid > 0 || !!inv.order_cancelled_at || busy === 'void_invoice',
            onClick: () => {
              if (paid > 0 || inv.order_cancelled_at) return;
              modal.confirm({
                title: t('Cancel this invoice?'),
                content: inv.order_cancelled_at
                  ? t('The order was canceled and this invoice still has values ​​or delivery. Adjustment by credit note instead of cancelling.')
                  : paid > 0
                    ? t('Reverse payments before voiding.')
                    : t('Quantities become available again in the order.'),
                okText: t('Cancel invoice'),
                cancelText: t('Back'),
                okButtonProps: { danger: true },
                onOk: () => run('void_invoice', { invoice_id: inv.id }, t('Voided invoice')),
              });
            },
          },
        ]
      : []),
  ];

  return (
    <>
      {modalCtx}
      <PageHeader
        back={{ to: '/faturas', label: t('Invoices') }}
        title={inv.number}
        subtitle={
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <InvoiceStatusChip status={inv.status} />
            <Link to={`/clientes/${inv.client_id}`}>{inv.client_name}</Link>
          </span>
        }
        extra={
          <>
            <Button data-testid="print-btn" icon={<PrinterOutlined />} onClick={() => window.print()}>
              {t('Print/PDF')}
            </Button>
            <Button icon={<CopyOutlined />} onClick={() => setDuplicating(true)} disabled={!lines.rows.length}>
              {t('Duplicate')}
            </Button>
            <Dropdown
              menu={{
                items: moreItems.map((it) =>
                  it?.key === 'pdf'
                    ? {
                        ...it,
                        label: (
                          <DownloadPdf document="invoice" record={inv.id}>
                            {t('Download PDF')}
                          </DownloadPdf>
                        ),
                      }
                    : it,
                ),
              }}
              trigger={['click']}
            >
              <Button icon={<MoreOutlined />}>{t('More actions')}</Button>
            </Dropdown>
            {canCredit && (
              <Button icon={<FileTextOutlined />} onClick={() => setCrediting(true)}>
                {t('Issue credit note')}
              </Button>
            )}
            {showReminder && (
              <Tooltip title={!remindEligibility.ok ? remindEligibility.reason : undefined}>
                <span>
                  <Button
                    icon={<BellOutlined />}
                    onClick={sendOverdueReminder}
                    disabled={!!busy || !remindEligibility.ok}
                  >
                    {t('Send reminder')}
                  </Button>
                </span>
              </Tooltip>
            )}
            {open && (
              <Button type="primary" icon={<DollarOutlined />} onClick={() => setPaying(true)} disabled={payments.loading || !!payments.error}>
                {t('Register payment')}
              </Button>
            )}
          </>
        }
      />
      {inv.order_cancelled_at && inv.status !== 'void' && (
        <Alert
          className="no-print"
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Order cancelled')}
          description={
            anyOpenInstallment
              ? t('The order was canceled and there are still outstanding amounts. Adjust the invoice for partial delivery before charging.')
              : t('This invoice has payments and therefore has not been cancelled. Reverse payments or adjust the credit note.')
          }
        />
      )}
      <div style={{ display: 'grid', gap: 16 }}>
        {issuerName ? (
          <section className="print-only" style={{ minWidth: 0, marginBottom: 12, fontSize: 14, lineHeight: 1.45 }}>
            <div style={{ fontWeight: 650, fontSize: 16 }}>{issuerName}</div>
            {issuerTaxId ? <div style={{ color: '#5b6570' }}>{`${company.tax_id_label ?? 'CNPJ'} ${issuerTaxId}`}</div> : null}
            {issuerAddress ? <div style={{ color: '#5b6570' }}>{issuerAddress}</div> : null}
            {issuerContact ? <div style={{ color: '#5b6570' }}>{issuerContact}</div> : null}
          </section>
        ) : null}
        <Panel>
          <StatGrid min={150}>
            <Field label="Total">{money(inv.total_minor)}</Field>
            <Field label={t('Received')}>{payments.error ? '—' : money(paid)}</Field>
            <Field label={t('Credits')}>{credits.error ? '—' : money(creditMinor)}</Field>
            <Field label={t('Balance')}>
              {payments.error ? '—' : money(inv.status === 'void' ? 0 : balance)}
              {inv.last_reminded_at ? (
                <Typography.Text type="secondary" style={{ display: 'block', fontSize: 12 }}>
                  {t('Last reminder: {{date}}', { date: formatReminderDate(inv.last_reminded_at) })}
                </Typography.Text>
              ) : null}
            </Field>
            <Field label={t('Issued')}>{formatDatePt(inv.issued_at)}</Field>
            {inv.sales_order_number && (
              <Field label={t('Order')}>
                {inv.sales_order_id ? <Typography.Link onClick={() => openRecordTab('sales', 'order', inv.sales_order_id!)}>{inv.sales_order_number}</Typography.Link> : inv.sales_order_number}
              </Field>
            )}
          </StatGrid>
          {open && brazil && pixCode && (
            <Field label={generatedPix ? t('Pix copy and paste (company key)') : t('Pix copy and paste')}>
              <div className="billing-break">
                <Typography.Text copyable code style={{ fontSize: 12 }}>
                  {pixCode}
                </Typography.Text>
              </div>
            </Field>
          )}
          <Field label={t('Digitizable bill line')}>
            <div className="billing-break" style={{ maxWidth: '100%' }}>
            <InlineField
              kind="text"
              label={t('Digitizable bill line')}
              maxLength={120}
              value={inv.boleto_linha_digitavel}
              onSave={saveBoleto}
              placeholder={t('Paste the digitable line of the bill')}
            />
            </div>
          </Field>
        </Panel>
        {emails.rows.length > 0 && (
          <div className="no-print" style={{ minWidth: 0 }}>
            <Panel title={t('Customer emails')} padded={false} style={{ overflow: 'hidden' }}>
              <EmailLog rows={emails.rows} />
            </Panel>
          </div>
        )}
        <Panel title={t('Installments')} padded={false} style={{ overflow: 'hidden' }}>
          <Table<Inst>
            rowKey="id"
            pagination={false}
            loading={installments.loading}
            dataSource={installments.rows}
            scroll={{ x: 480 }}
            columns={[
              { title: t('Installment'), dataIndex: 'seq' },
              { title: t('Due date'), dataIndex: 'due_date', render: (d: string) => formatDatePt(d) },
              { title: 'Status', dataIndex: 'status', render: (s: string, r) => <InstallmentStatusChip status={s} dueDate={r.due_date} /> },
              { title: t('Amount'), dataIndex: 'amount_minor', align: 'right', render: (v: number) => <span style={tabular}>{money(v)}</span> },
              {
                title: t('Payment book'),
                key: 'print',
                width: 96,
                render: (_, r) => {
                  const row = docInstallments.find((i) => i.seq === r.seq && i.due_date === r.due_date);
                  if (!row || (row.status !== 'open' && row.status !== 'overdue')) return null;
                  return (
                    <Button size="small" icon={<PrinterOutlined />} onClick={() => saveInstallmentHtml(company, doc, row)}>
                      {t('Installment')}
                    </Button>
                  );
                },
              },
            ]}
          />
        </Panel>
        <Panel title={t('Items')} padded={false} style={{ overflow: 'hidden' }}>
          <Table<Line>
            rowKey="id"
            pagination={false}
            loading={lines.loading}
            dataSource={lines.rows}
            scroll={{ x: 640 }}
            columns={[
              { title: '#', dataIndex: 'line_no', width: 48 },
              {
                title: t('Product'),
                key: 'product',
                render: (_, r) =>
                  r.sales_order_id && r.sales_order_line_id ? (
                    <Typography.Link onClick={() => openApp('sales', `/pedidos/${r.sales_order_id}/itens/${r.sales_order_line_id}`)}>{r.product_code ?? t('Order line')}</Typography.Link>
                  ) : (
                    (r.product_code ?? '—')
                  ),
              },
              { title: t('Description'), dataIndex: 'description', render: (v) => v ?? '—' },
              { title: t('Qty'), dataIndex: 'qty', align: 'right', render: (v) => <span style={tabular}>{Number(v).toLocaleString(currentLocale())}</span> },
              { title: t('Unitary'), dataIndex: 'unit_price_minor', align: 'right', render: (v: number) => <span style={tabular}>{money(v)}</span> },
              { title: 'Total', dataIndex: 'line_total_minor', align: 'right', render: (v: number) => <b style={tabular}>{money(v)}</b> },
            ]}
          />
        </Panel>
        <section className="print-only" style={{ minWidth: 0, marginTop: 8, textAlign: 'right', fontSize: 14 }}>
          <div>{t('Subtotal')} {money(Number(inv.subtotal_minor ?? inv.total_minor))}</div>
          {Number(inv.discount_minor) > 0 && <div>{t('Discount')} −{money(Number(inv.discount_minor))}</div>}
          {Number(inv.tax_minor) > 0 && <div>{t('Taxes')} {money(Number(inv.tax_minor))}</div>}
          <div style={{ fontWeight: 650, fontSize: 16 }}>{t('Total')} {money(inv.total_minor)}</div>
          <div>{t('Balance')} {money(inv.status === 'void' ? 0 : balance)}</div>
          {next && balance > 0 ? <div>{t('Due date')} {formatDatePt(next.due_date)}</div> : null}
        </section>
        {credits.rows.length > 0 && (
          <div className="no-print" style={{ minWidth: 0 }}>
            <Panel title={t('Credit notes')} padded={false} style={{ overflow: 'hidden' }}>
              <Table<CreditRow>
                rowKey="id"
                pagination={false}
                loading={credits.loading}
                dataSource={credits.rows}
                scroll={{ x: 640 }}
                columns={[
                  { title: t('Number'), dataIndex: 'number', render: (n: string, r) => <>{n}{r.status === 'void' && <> <Pill tone="neutral">{t('Void')}</Pill></>}</> },
                  { title: t('Date'), dataIndex: 'issued_on', render: (d: string | null) => formatDatePt(d) },
                  { title: t('Reason'), dataIndex: 'reason' },
                  { title: t('Amount'), dataIndex: 'amount_minor', align: 'right', render: (v: number) => <span style={tabular}>{money(v)}</span> },
                  { title: 'Status', dataIndex: 'status', render: (s: string) => (s === 'void' ? t('Void') : t('Issued')) },
                ]}
              />
            </Panel>
          </div>
        )}
        <div className="no-print" style={{ minWidth: 0 }}>
          <Panel title={t('Payments')} padded={false} style={{ overflow: 'hidden' }}>
            <PaymentsTable rows={payments.rows} loading={payments.loading} />
          </Panel>
        </div>
      </div>
      <PaymentForm open={paying} onClose={() => setPaying(false)} invoiceId={inv.id} currency={inv.currency} balance={balance} suggested={suggested} />
      <NewCreditDrawer open={crediting} onClose={() => setCrediting(false)} invoice={{ id: inv.id, number: inv.number, client_name: inv.client_name, total_minor: Number(inv.total_minor), settled_minor: Number(inv.total_minor) - balance, credited_minor: creditMinor }} />
      <InvoiceForm
        open={duplicating}
        onClose={() => setDuplicating(false)}
        currency={inv.currency}
        initial={{
          client_id: inv.client_id,
          items: invoiceLinesToFormItems(lines.rows),
          count: 1,
          first_due: dayjs().add(30, 'day'),
        }}
      />
    </>
  );
}
