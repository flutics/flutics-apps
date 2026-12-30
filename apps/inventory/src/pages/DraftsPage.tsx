import { t } from '../i18n';
import { useState } from 'react';
import { Alert, Button, Form, Input, InputNumber, Modal, Popconfirm, Segmented, Select, Table, Tooltip, theme } from 'antd';
import { CheckOutlined, DownloadOutlined, FilePdfOutlined, FileTextOutlined, InboxOutlined, LockOutlined, PlusOutlined, PrinterOutlined, SendOutlined, StopOutlined } from '@ant-design/icons';
import { AddDraftLineModal, NewPurchaseDraftModal } from '../components/DraftPurchaseModals';
import { Link, navigateApp, toast, useAppRoute, useQuery } from '@flutics/sdk';
import { EmptyState, Field, PageHeader, Panel, Pill, RowCard, Sku, queryFallback, tabular } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { exportCsv } from '../utils/exportCsv';
import { fromMinor } from '../flutics-ui';
import { savePdf } from '../utils/pdf';
import { DRAFT_ORIGIN, DRAFT_STATUS, LINE_REASON, formatDate, formatQty, isLateOrder, relativeTime } from '../utils/labels';
import { formatMinor } from '../utils/money';

type Row = Record<string, unknown>;
type Refetchable = { refetch: () => Promise<unknown> };

const OPEN = ['draft', 'approved', 'sent', 'partially_received'];
const RECEIVABLE = ['sent', 'partially_received'];
const CANCELLABLE = ['draft', 'approved', 'sent', 'partially_received'];

export function DraftsPage() {
  const { token } = theme.useToken();
  const mobile = useBreakpoint(1023);
  const route = useAppRoute();
  const draftId = route.path.match(/^\/minutas\/([^/]+)/)?.[1];
  const [scope, setScope] = useState<'open' | 'all'>('open');
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const list = useQuery<Row>('drafts_list', { status: 'all' });
  const { run, busy } = useRun();

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const lateCount = list.rows.filter((d) => isLateOrder(d.status, d.expected_on, today)).length;
  const rows = list.rows.filter((d) => scope === 'all' || OPEN.includes(String(d.status)));
  const selected = draftId ?? (mobile ? undefined : String(rows[0]?.id ?? list.rows[0]?.id ?? ''));

  const fallback = queryFallback(list, t('Purchase drafts'));
  if (fallback) return fallback;

  const generate = () =>
    run('generate_purchase_drafts', { scope: 'low_stock', client_ref: crypto.randomUUID() }, { success: t('Replenishment purchase drafts generated'), refetch: [list] });

  const localDate = (v: unknown) => new Date(String(v)).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const exportMinutasCsv = () => {
    void exportCsv(
      'minutas.csv',
      [t('Number'), t('Supplier'), 'Status', t('Source'), t('Currency'), 'Total', t('Delivery forecast'), t('Updated in')],
      rows.map((d) => [
        String(d.number),
        d.supplier ? String(d.supplier) : '',
        DRAFT_STATUS[String(d.status)]?.label ?? String(d.status),
        DRAFT_ORIGIN[String(d.origin)] ?? String(d.origin ?? ''),
        String(d.currency ?? 'BRL'),
        fromMinor(Number(d.total_minor ?? 0), String(d.currency ?? 'BRL')),
        d.expected_on ? String(d.expected_on).slice(0, 10) : '',
        d.updated_at ? localDate(d.updated_at) : '',
      ]),
    );
  };

  const listPanel = (
    <Panel
      padded={false}
      title={t('Purchase drafts')}
      extra={
        <Segmented
          size="small"
          value={scope}
          onChange={(v) => setScope(v as 'open' | 'all')}
          options={[
            { value: 'open', label: `${t('Open')} · ${list.rows.filter((d) => OPEN.includes(String(d.status))).length}${lateCount ? ` (${lateCount} ${t('late')})` : ''}` },
            { value: 'all', label: t('All') },
          ]}
        />
      }
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={<FileTextOutlined />}
          title={scope === 'open' ? t('No open drafts') : t('No drafts yet')}
          description={t('Use New Order to create a manual draft, or generate drafts via stock alerts and automatic replenishment.')}
          action={{ label: t('Generate replenishment drafts'), onClick: generate, loading: busy === 'generate_purchase_drafts' }}
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 8 }}>
          {rows.map((d) => {
            const st = DRAFT_STATUS[String(d.status)] ?? { label: String(d.status), tone: 'neutral' as const };
            return (
              <RowCard key={String(d.id)} active={String(d.id) === selected} onClick={() => navigateApp(`/minutas/${String(d.id)}`)}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                  <span style={{ fontWeight: 650, ...tabular }}>{String(d.number)}</span>
                  <span style={{ display: 'flex', gap: 6 }}>
                    {isLateOrder(d.status, d.expected_on, today) && <Pill tone="danger">{t('Late')}</Pill>}
                    <Pill tone={st.tone}>{st.label}</Pill>
                  </span>
                </div>
                <div style={{ fontSize: 13, marginTop: 4, color: d.supplier ? token.colorText : token.colorWarning }}>{d.supplier ? String(d.supplier) : t('No supplier')}</div>
                <div style={{ ...tabular, fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
                  {formatMinor(Number(d.total_minor ?? 0), String(d.currency ?? 'BRL'))} · {d.expected_on && OPEN.includes(String(d.status)) ? t('Expected {{date}}', { date: formatDate(d.expected_on) }) : relativeTime(d.updated_at)}
                </div>
              </RowCard>
            );
          })}
        </div>
      )}
    </Panel>
  );

  if (mobile && draftId) return <DraftDetail id={draftId} onChanged={list} mobile />;

  return (
    <>
      <div className="no-print">
        <PageHeader
          eyebrow={t('Purchasing')}
          title={t('Purchase drafts')}
          subtitle={t('Manual purchase orders or those generated by alerts. Review, approve and submit to supplier.')}
          extra={
            <>
              <Button type="primary" icon={<PlusOutlined />} onClick={() => setNewOrderOpen(true)}>
                {t('New order')}
              </Button>
              <Button icon={<DownloadOutlined />} onClick={exportMinutasCsv} disabled={!rows.length}>
                CSV
              </Button>
              <Button icon={<FileTextOutlined />} loading={busy === 'generate_purchase_drafts'} onClick={generate}>
                {t('Generate purchase drafts')}
              </Button>
            </>
          }
        />
      </div>
      {mobile ? (
        <div className="no-print">{listPanel}</div>
      ) : (
        <div className="inv-split" style={{ display: 'grid', gridTemplateColumns: '300px minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
          <div className="no-print">{listPanel}</div>
          {selected ? <DraftDetail key={selected} id={selected} onChanged={list} mobile={false} /> : <Panel><EmptyState title={t('Select a draft')} /></Panel>}
        </div>
      )}
      <NewPurchaseDraftModal
        open={newOrderOpen}
        onClose={() => setNewOrderOpen(false)}
        drafts={list.rows.map((d) => ({
          id: String(d.id),
          status: String(d.status),
          supplier_id: d.supplier_id ? String(d.supplier_id) : undefined,
          currency: d.currency ? String(d.currency) : undefined,
        }))}
        listRefetch={list}
      />
    </>
  );
}

export function buildReceiveReason(note?: string) {
  const text = note?.trim();
  return text ? t('Receipt of draft · {{note}}', { note: text }) : t('Receipt of draft');
}

export function DraftDetail({ id, onChanged, mobile }: { id: string; onChanged: Refetchable; mobile: boolean }) {
  const { token } = theme.useToken();
  const detail = useQuery<Row>('draft_detail', { draft_id: id });
  const lines = useQuery<Row>('draft_lines', { draft_id: id });
  const receipts = useQuery<Row>('draft_receipts', { draft_id: id });
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const settings = useQuery<{ default_location_id?: string }>('get_settings');
  const { run, busy } = useRun();
  const [edits, setEdits] = useState<Record<string, number | null>>({});
  const [receiving, setReceiving] = useState<Row | null>(null);
  const [addLineOpen, setAddLineOpen] = useState(false);
  const [form] = Form.useForm();
  const d = detail.rows[0];

  const fallback = queryFallback(detail, t('Draft'));
  if (fallback) return fallback;
  if (!d)
    return (
      <Panel>
        <EmptyState title={t('Draft not found')} description={t('It may have been removed.')} action={{ label: t('View drafts'), onClick: () => navigateApp('/minutas') }} />
      </Panel>
    );

  const status = String(d.status);
  const st = DRAFT_STATUS[status] ?? { label: status, tone: 'neutral' as const };
  const currency = String(d.currency ?? 'BRL');
  const money = (v: unknown) => (v == null ? '—' : formatMinor(Number(v), currency));
  const editable = status === 'draft';
  const refresh = [detail, lines, receipts, onChanged];
  const hasReceipts = lines.rows.some((l) => Number(l.received_qty ?? 0) > 0);
  const act = (action: string, success: string, extra: Row = {}) => run(action, { draft_id: id, ...extra }, { success, refetch: refresh });

  const commitQty = async (line: Row) => {
    const v = edits[String(line.id)];
    if (v == null || v <= 0 || v === Number(line.qty)) {
      setEdits((e) => ({ ...e, [String(line.id)]: null }));
      return;
    }
    await run('edit_draft_line', { line_id: line.id, qty: v }, { success: t('Updated quantity'), refetch: refresh });
    setEdits((e) => ({ ...e, [String(line.id)]: null }));
  };

  const hdr = ['SKU', 'Item', t('Qty'), 'Un.', t('Unit price.'), 'Total'];
  const csvRows = () =>
    lines.rows.map((l) => [String(l.sku), String(l.item_name), Number(l.qty), String(l.uom ?? ''), fromMinor(Number(l.unit_price_minor), currency), fromMinor(Number(l.line_total_minor), currency)]);
  const pdfRows = () =>
    lines.rows.map((l) => [String(l.sku), String(l.item_name), formatQty(Number(l.qty)), String(l.uom ?? ''), money(l.unit_price_minor), money(l.line_total_minor)]);
  const onExportCsv = () => {
    void exportCsv(`minuta-${String(d.number)}.csv`, hdr, csvRows());
  };
  const exportPdf = async () => {
    const rows = pdfRows();
    try {
      await savePdf(`draft-${String(d.number)}.pdf`, `${t('Draft')} ${String(d.number)} - ${String(d.supplier ?? t('No supplier'))} - ${t('Total')} ${money(d.total_minor)}`, hdr, rows);
      toast(t('Exported PDF'));
    } catch {
      toast(t('Unable to export PDF'), 'error');
    }
  };

  const openReceive = (l: Row) => {
    const remaining = Math.max(0, Number(l.qty) - Number(l.received_qty ?? 0));
    form.setFieldsValue({ qty: remaining, location_id: settings.rows[0]?.default_location_id ?? locations.rows[0]?.id, note: '' });
    setReceiving(l);
  };
  const submitReceive = async () => {
    const v = await form.validateFields();
    const l = receiving!;
    const res = await run(
      'receive_draft_line',
      { line_id: l.id, item_id: l.item_id, qty: v.qty, location_id: v.location_id, reason: buildReceiveReason(v.note) },
      { success: t('Registered receipt'), flushAlerts: true, refetch: refresh },
    );
    if (res) setReceiving(null);
  };
  const receiveRemaining =
    receiving == null ? 0 : Math.max(0, Number(receiving.qty) - Number(receiving.received_qty ?? 0));

  const qtyCell = (l: Row) => {
    const key = String(l.id);
    const lock = l.qty_locked ? (
      <Tooltip title={t('Manually defined quantity; automatic reset does not change it')}>
        <LockOutlined style={{ color: token.colorWarning }} aria-label={t('Manual quantity')} />
      </Tooltip>
    ) : null;
    if (!editable)
      return (
        <span style={{ ...tabular, fontWeight: 600, display: 'inline-flex', gap: 6, alignItems: 'center' }}>
          {lock}
          {formatQty(Number(l.qty), String(l.uom ?? ''))}
        </span>
      );
    return (
      <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
      {lock}
      <InputNumber
        size="small"
        min={0.0001}
        value={edits[key] ?? Number(l.qty)}
        onChange={(n) => setEdits((e) => ({ ...e, [key]: n }))}
        onBlur={() => commitQty(l)}
        onPressEnter={() => commitQty(l)}
        suffix={String(l.uom ?? '') || undefined}
        style={{ width: 120 }}
        aria-label={t('Quantity of {{sku}}', { sku: String(l.sku) })}
      />
      </span>
    );
  };

  const receivedCell = (l: Row) => {
    const rec = Number(l.received_qty ?? 0);
    const full = rec >= Number(l.qty);
    return <span style={{ ...tabular, color: full ? token.colorSuccess : rec ? token.colorWarning : token.colorTextTertiary }}>{formatQty(rec)} / {formatQty(Number(l.qty))}</span>;
  };

  const receiveBtn = (l: Row) =>
    RECEIVABLE.includes(status) && Number(l.received_qty ?? 0) < Number(l.qty) ? (
      <Button size="small" icon={<InboxOutlined />} onClick={() => openReceive(l)}>
        {t('Receive')}
      </Button>
    ) : null;

  const actions = (
    <>
      <Button icon={<PrinterOutlined />} onClick={() => window.print()} disabled={!lines.rows.length}>
        {t('Print')}
      </Button>
      <Button icon={<DownloadOutlined />} onClick={onExportCsv} disabled={!lines.rows.length}>CSV</Button>
      <Button icon={<FilePdfOutlined />} onClick={exportPdf} disabled={!lines.rows.length}>PDF</Button>
      {CANCELLABLE.includes(status) && !hasReceipts && (
        <Popconfirm title={t('Cancel this draft?')} description={t('It no longer counts as “receivable”.')} okText={t('Cancel draft')} okButtonProps={{ danger: true }} cancelText={t('Back')} onConfirm={() => act('cancel_purchase_draft', t('Draft canceled'))}>
          <Button danger type="text" icon={<StopOutlined />} loading={busy === 'cancel_purchase_draft'}>{t('Cancel')}</Button>
        </Popconfirm>
      )}
      {status === 'draft' && d.supplier_id && (
        <Button icon={<PlusOutlined />} onClick={() => setAddLineOpen(true)}>
          {t('Add item')}
        </Button>
      )}
      {status === 'draft' && (
        <Button type="primary" icon={<CheckOutlined />} loading={busy === 'approve_purchase_draft'} disabled={!d.supplier_id || !lines.rows.length} onClick={() => act('approve_purchase_draft', t('Approved draft'))}>
          {t('Approve')}
        </Button>
      )}
      {status === 'approved' && (
        <Popconfirm title={t('Send to supplier?')} description={t('Contacts who receive drafts will be notified by email.')} okText={t('Send')} cancelText={t('Back')} onConfirm={() => act('send_purchase_draft', t('Draft sent to supplier'))}>
          <Button type="primary" icon={<SendOutlined />} loading={busy === 'send_purchase_draft'}>{t('Send to supplier')}</Button>
        </Popconfirm>
      )}
    </>
  );

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 24, padding: '14px 18px', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
      <span style={{ color: token.colorTextSecondary }}>{t('Total of the draft')}</span>
      <b style={{ ...tabular, fontSize: 16 }}>{money(d.total_minor)}</b>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
      <section className="print-only" style={{ marginBottom: 8 }}>
        <div style={{ fontSize: 22, fontWeight: 650, letterSpacing: '-0.02em', marginBottom: 12 }}>{t('Purchase order {{number}}', { number: String(d.number) })}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px 24px', fontSize: 14 }}>
          <div><div style={{ fontSize: 12, color: '#666' }}>{t('Supplier')}</div><div>{d.supplier ? String(d.supplier) : '—'}</div></div>
          <div><div style={{ fontSize: 12, color: '#666' }}>{t('Payment term')}</div><div>{d.payment_terms ? String(d.payment_terms) : '—'}</div></div>
          <div><div style={{ fontSize: 12, color: '#666' }}>{t('Order date')}</div><div>{d.created_at ? formatDate(d.created_at) : '—'}</div></div>
          <div><div style={{ fontSize: 12, color: '#666' }}>{t('Delivery forecast')}</div><div>{d.expected_on ? formatDate(d.expected_on) : '—'}</div></div>
          <div><div style={{ fontSize: 12, color: '#666' }}>{t('Currency')}</div><div>{currency}</div></div>
        </div>
      </section>
      {mobile && (
        <div className="no-print">
          <PageHeader back={{ to: '/minutas', label: t('Purchase drafts') }} title={String(d.number)} />
        </div>
      )}
      <div className="no-print">
      <Panel>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div>
            {!mobile && <div style={{ fontSize: 20, fontWeight: 650, letterSpacing: '-0.01em', ...tabular }}>{t('Draft')} {String(d.number)}</div>}
            <div style={{ display: 'flex', gap: 6, marginTop: mobile ? 0 : 6, flexWrap: 'wrap' }}>
              <Pill tone={st.tone}>{st.label}</Pill>
              <Pill tone="neutral" dot={false}>{DRAFT_ORIGIN[String(d.origin)] ?? String(d.origin ?? 'Manual')}</Pill>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>
        </div>
        {status === 'draft' && !d.supplier_id && (
          <Alert className="no-print" style={{ marginTop: 16 }} type="warning" showIcon message={t('Draft without supplier')} description={t('Set a preferred supplier on items so you can approve.')} />
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16, marginTop: 18, paddingTop: 16, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
          <Field label={t('Supplier')}>{d.supplier_id ? <Link to={`/fornecedores/${String(d.supplier_id)}`}>{String(d.supplier)}</Link> : <span style={{ color: token.colorWarning }}>{t('No supplier')}</span>}</Field>
          <Field label={t('Payment term')}>{d.payment_terms ? String(d.payment_terms) : '—'}</Field>
          <Field label={t('Delivery forecast')}>{d.expected_on ? formatDate(d.expected_on) : '—'}</Field>
          <Field label="Total">
            <span style={{ ...tabular, fontSize: 18 }}>{money(d.total_minor)}</span>
            <span style={{ display: 'block', fontSize: 12, fontWeight: 400, color: token.colorTextTertiary }}>
              {lines.rows.length === 1 ? t('{{n}} item', { n: 1 }) : t('{{n}} items', { n: lines.rows.length })} · {currency}
            </span>
          </Field>
        </div>
      </Panel>
      </div>

      <Panel title={`${t('Items')} · ${lines.rows.length}`} padded={false}>
        {lines.rows.length === 0 ? (
          <EmptyState title={t('Draft without items')} description={t('Use Add Item or wait for a stock alert linked to this supplier.')} />
        ) : mobile ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
            {lines.rows.map((l) => {
              const r = LINE_REASON[String(l.reason)];
              return (
                <RowCard key={String(l.id)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ minWidth: 0 }}>
                      <Link to={`/item/${String(l.item_id)}`} style={{ fontWeight: 600, color: token.colorText }}>{String(l.item_name)}</Link>
                      <div style={{ marginTop: 3, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Sku>{String(l.sku)}</Sku>
                        {r && <span className="no-print"><Pill tone={r.tone}>{r.label}</Pill></span>}
                      </div>
                    </div>
                    <b style={{ ...tabular, whiteSpace: 'nowrap' }}>{money(l.line_total_minor)}</b>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    {qtyCell(l)}
                    <span style={{ ...tabular, fontSize: 12.5, color: token.colorTextSecondary }}>× {money(l.unit_price_minor)}</span>
                  </div>
                  {RECEIVABLE.includes(status) && (
                    <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                      <span style={{ fontSize: 12.5 }}>{t('Received')} {receivedCell(l)}</span>
                      {receiveBtn(l)}
                    </div>
                  )}
                </RowCard>
              );
            })}
          </div>
        ) : (
          <Table<Row>
            rowKey="id"
            dataSource={lines.rows}
            pagination={false}
            scroll={{ x: 820 }}
            columns={[
              {
                title: 'Item',
                key: 'item',
                render: (_, l) => (
                  <div>
                    <Link to={`/item/${String(l.item_id)}`} style={{ fontWeight: 600, color: token.colorText }}>{String(l.item_name)}</Link>
                    <div style={{ marginTop: 3 }}><Sku>{String(l.sku)}</Sku></div>
                  </div>
                ),
              },
              { title: t('Reason'), className: 'no-print', onHeaderCell: () => ({ className: 'no-print' }), dataIndex: 'reason', width: 150, render: (v: string) => (LINE_REASON[v] ? <Pill tone={LINE_REASON[v].tone}>{LINE_REASON[v].label}</Pill> : '—') },
              { title: t('Suggested'), className: 'no-print', onHeaderCell: () => ({ className: 'no-print' }), dataIndex: 'qty_suggested', align: 'right', width: 90, render: (v) => <span style={{ ...tabular, color: token.colorTextSecondary }}>{v == null ? '—' : formatQty(Number(v))}</span> },
              { title: t('Quantity'), key: 'qty', align: 'right', width: 170, render: (_, l) => qtyCell(l) },
              ...(RECEIVABLE.includes(status) || status === 'received' ? [{ title: t('Received'), className: 'no-print', onHeaderCell: () => ({ className: 'no-print' }), key: 'rec', align: 'right' as const, width: 110, render: (_: unknown, l: Row) => receivedCell(l) }] : []),
              { title: t('Unit price.'), dataIndex: 'unit_price_minor', align: 'right', width: 120, render: (v) => <span style={tabular}>{money(v)}</span> },
              { title: 'Total', dataIndex: 'line_total_minor', align: 'right', width: 130, render: (v) => <b style={tabular}>{money(v)}</b> },
              ...(RECEIVABLE.includes(status) ? [{ title: '', className: 'no-print', onHeaderCell: () => ({ className: 'no-print' }), key: 'act', align: 'right' as const, width: 110, render: (_: unknown, l: Row) => receiveBtn(l) }] : []),
            ]}
          />
        )}
        {lines.rows.length > 0 && footer}
      </Panel>

      {receipts.rows.length > 0 ? (
        <Panel title={t('Receipt history')} padded={false}>
          {mobile ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 10 }}>
              {receipts.rows.map((r) => (
                <RowCard key={String(r.id)}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ ...tabular, fontSize: 13, color: token.colorTextSecondary }}>{formatDate(r.created_at)}</span>
                    {r.reversed ? <Pill tone="neutral">{t('Reversed')}</Pill> : null}
                  </div>
                  <div style={{ marginTop: 6, fontWeight: 600 }}>
                    {String(r.item_name)} <Sku>{String(r.sku)}</Sku>
                  </div>
                  <div style={{ ...tabular, fontSize: 13, marginTop: 6, color: token.colorTextSecondary }}>
                    {formatQty(Number(r.qty), String(r.uom ?? ''))}
                    {r.location ? ` · ${String(r.location)}` : ''}
                  </div>
                  {r.reason ? <div style={{ fontSize: 12.5, marginTop: 6, color: token.colorTextTertiary }}>{String(r.reason)}</div> : null}
                </RowCard>
              ))}
            </div>
          ) : (
            <Table<Row>
              rowKey="id"
              dataSource={receipts.rows}
              pagination={false}
              scroll={{ x: 720 }}
              columns={[
                { title: t('Date'), dataIndex: 'created_at', width: 120, render: (v) => <span style={tabular}>{formatDate(v)}</span> },
                {
                  title: 'Item',
                  key: 'item',
                  render: (_, r) => (
                    <div>
                      <span style={{ fontWeight: 600 }}>{String(r.item_name)}</span>
                      <div style={{ marginTop: 2 }}><Sku>{String(r.sku)}</Sku></div>
                    </div>
                  ),
                },
                { title: t('Qty'), dataIndex: 'qty', align: 'right', width: 90, render: (v, r) => <span style={tabular}>{formatQty(Number(v), String(r.uom ?? ''))}</span> },
                { title: t('Location'), dataIndex: 'location', width: 140, render: (v) => (v ? String(v) : '—') },
                { title: t('Note'), dataIndex: 'reason', ellipsis: true, render: (v) => (v ? String(v) : '—') },
                {
                  title: '',
                  key: 'rev',
                  width: 100,
                  render: (_, r) => (r.reversed ? <Pill tone="neutral">{t('Reversed')}</Pill> : null),
                },
              ]}
            />
          )}
        </Panel>
      ) : null}

      {d.notes ? (
        <Panel title={t('Notes to supplier')}>
          <div style={{ whiteSpace: 'pre-wrap' }}>{String(d.notes)}</div>
        </Panel>
      ) : null}
      <div className="no-print" style={{ fontSize: 12, color: token.colorTextTertiary }}>
        {t('Suggested = open shortages + (minimum − available − receivable), rounded up to the minimum batch and the supplier\'s packaging.')}
      </div>

      <AddDraftLineModal
        open={addLineOpen}
        onClose={() => setAddLineOpen(false)}
        draftId={id}
        currency={currency}
        linked={lines.rows.map((l) => String(l.item_id))}
        refetch={refresh}
      />
      <Modal
        open={Boolean(receiving)}
        title={receiving ? t('Receive {{sku}}', { sku: String(receiving.sku) }) : ''}
        okText={t('Register receipt')}
        cancelText={t('Cancel')}
        onOk={submitReceive}
        onCancel={() => setReceiving(null)}
        confirmLoading={busy === 'receive_draft_line'}
        forceRender
      >
        <div style={{ fontSize: 13, color: token.colorTextSecondary, marginTop: 4 }}>
          {t('Remaining:')} {formatQty(receiveRemaining, receiving?.uom ? String(receiving.uom) : undefined)}
        </div>
        <Form form={form} layout="vertical" requiredMark={false} style={{ marginTop: 12 }}>
          <Form.Item name="qty" label={t('Quantity received')} rules={[{ required: true, message: t('Enter the quantity') }, { type: 'number', min: 0.0001, message: t('Must be greater than zero') }]}>
            <InputNumber style={{ width: '100%' }} suffix={receiving?.uom ? String(receiving.uom) : undefined} />
          </Form.Item>
          <Form.Item name="location_id" label={t('Destination location')} rules={[{ required: true, message: t('Choose the location') }]}>
            <Select options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} notFoundContent={t('No locations registered. Create the first one in Move stock.')} />
          </Form.Item>
          <Form.Item name="note" label={t('Observation / NF')} rules={[{ max: 200, message: t('Maximum 200 characters') }]}>
            <Input.TextArea rows={2} maxLength={200} placeholder={t('NF number or observation (optional)')} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
