import { useRef, useState } from 'react';
import { Alert, Button, Form, InputNumber, Modal, Popconfirm, Segmented, Select, Table, Tooltip, theme } from 'antd';
import { CheckOutlined, DownloadOutlined, FilePdfOutlined, FileTextOutlined, InboxOutlined, LockOutlined, SendOutlined, StopOutlined } from '@ant-design/icons';
import { Link, navigateApp, toast, useAppRoute, useQuery } from '@flutics/sdk';
import { EmptyState, Field, PageHeader, PageSkeleton, Panel, Pill, RowCard, Sku, tabular } from '../components/ui';
import { useBreakpoint } from '../hooks/useBreakpoint';
import { useRun } from '../hooks/useRun';
import { saveCsv } from '../utils/csv';
import { savePdf } from '../utils/pdf';
import { DRAFT_ORIGIN, DRAFT_STATUS, LINE_REASON, formatDate, formatQty, isLateOrder, relativeTime } from '../utils/labels';
import { formatMinor } from '../utils/money';
import { receiptDueDate } from '../utils/receiptBill';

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
  const list = useQuery<Row>('drafts_list', { status: 'all' });
  const { run, busy } = useRun();

  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const lateCount = list.rows.filter((d) => isLateOrder(d.status, d.expected_on, today)).length;
  const rows = list.rows.filter((d) => scope === 'all' || OPEN.includes(String(d.status)));
  const selected = draftId ?? (mobile ? undefined : String(rows[0]?.id ?? list.rows[0]?.id ?? ''));

  if (list.loading && !list.data) return <PageSkeleton />;

  const generate = () =>
    run('generate_purchase_drafts', { scope: 'low_stock', client_ref: crypto.randomUUID() }, { success: 'Minutas de reposição geradas', refetch: [list] });

  const listPanel = (
    <Panel
      padded={false}
      title="Minutas"
      extra={
        <Segmented
          size="small"
          value={scope}
          onChange={(v) => setScope(v as 'open' | 'all')}
          options={[
            { value: 'open', label: `Abertas · ${list.rows.filter((d) => OPEN.includes(String(d.status))).length}${lateCount ? ` (${lateCount} atrasadas)` : ''}` },
            { value: 'all', label: 'Todas' },
          ]}
        />
      }
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={<FileTextOutlined />}
          title={scope === 'open' ? 'Nenhuma minuta aberta' : 'Nenhuma minuta ainda'}
          description="Minutas são criadas pelos alertas de estoque ou pela reposição automática."
          action={{ label: 'Gerar minutas de reposição', onClick: generate, loading: busy === 'generate_purchase_drafts' }}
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
                    {isLateOrder(d.status, d.expected_on, today) && <Pill tone="danger">Atrasada</Pill>}
                    <Pill tone={st.tone}>{st.label}</Pill>
                  </span>
                </div>
                <div style={{ fontSize: 13, marginTop: 4, color: d.supplier ? token.colorText : token.colorWarning }}>{d.supplier ? String(d.supplier) : 'Sem fornecedor'}</div>
                <div style={{ ...tabular, fontSize: 12, color: token.colorTextTertiary, marginTop: 2 }}>
                  {formatMinor(Number(d.total_minor ?? 0), String(d.currency ?? 'BRL'))} · {d.expected_on && OPEN.includes(String(d.status)) ? `Previsão ${formatDate(d.expected_on)}` : relativeTime(d.updated_at)}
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
      <PageHeader
        eyebrow="Compras"
        title="Minutas de compra"
        subtitle="Rascunhos de pedido de compra gerados pelos alertas. Revise, aprove e envie ao fornecedor."
        extra={
          <Button icon={<FileTextOutlined />} loading={busy === 'generate_purchase_drafts'} onClick={generate}>
            Gerar minutas
          </Button>
        }
      />
      {mobile ? (
        listPanel
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '300px minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
          {listPanel}
          {selected ? <DraftDetail key={selected} id={selected} onChanged={list} mobile={false} /> : <Panel><EmptyState title="Selecione uma minuta" /></Panel>}
        </div>
      )}
    </>
  );
}

function DraftDetail({ id, onChanged, mobile }: { id: string; onChanged: Refetchable; mobile: boolean }) {
  const { token } = theme.useToken();
  const detail = useQuery<Row>('draft_detail', { draft_id: id });
  const lines = useQuery<Row>('draft_lines', { draft_id: id });
  const locations = useQuery<{ id: string; name: string }>('locations_list');
  const settings = useQuery<{ default_location_id?: string }>('get_settings');
  const { run, busy } = useRun();
  const [edits, setEdits] = useState<Record<string, number | null>>({});
  const [receiving, setReceiving] = useState<Row | null>(null);
  const attempt = useRef('');
  const [form] = Form.useForm();
  const d = detail.rows[0];

  if (!d && detail.loading) return <Panel><PageSkeleton /></Panel>;
  if (!d)
    return (
      <Panel>
        <EmptyState title="Minuta não encontrada" description="Ela pode ter sido removida." action={{ label: 'Ver minutas', onClick: () => navigateApp('/minutas') }} />
      </Panel>
    );

  const status = String(d.status);
  const st = DRAFT_STATUS[status] ?? { label: status, tone: 'neutral' as const };
  const currency = String(d.currency ?? 'BRL');
  const money = (v: unknown) => (v == null ? '—' : formatMinor(Number(v), currency));
  const editable = status === 'draft';
  const refresh = [detail, lines, onChanged];
  const act = (action: string, success: string, extra: Row = {}) => run(action, { draft_id: id, ...extra }, { success, refetch: refresh });

  const commitQty = async (line: Row) => {
    const v = edits[String(line.id)];
    if (v == null || v <= 0 || v === Number(line.qty)) {
      setEdits((e) => ({ ...e, [String(line.id)]: null }));
      return;
    }
    await run('edit_draft_line', { line_id: line.id, qty: v }, { success: 'Quantidade atualizada', refetch: refresh });
    setEdits((e) => ({ ...e, [String(line.id)]: null }));
  };

  const exportRows = () => {
    const hdr = ['SKU', 'Item', 'Qtd', 'Un.', 'Preço unit.', 'Total'];
    const rows = lines.rows.map((l) => [String(l.sku), String(l.item_name), formatQty(Number(l.qty)), String(l.uom ?? ''), money(l.unit_price_minor), money(l.line_total_minor)]);
    return { hdr, rows };
  };
  const exportCsv = async () => {
    const { hdr, rows } = exportRows();
    try {
      await saveCsv(`minuta-${String(d.number)}.csv`, hdr, rows);
      toast('CSV exportado');
    } catch {
      toast('Não foi possível exportar o CSV', 'error');
    }
  };
  const exportPdf = async () => {
    const { hdr, rows } = exportRows();
    try {
      await savePdf(`minuta-${String(d.number)}.pdf`, `Minuta ${String(d.number)} - ${String(d.supplier ?? 'Sem fornecedor')} - Total ${money(d.total_minor)}`, hdr, rows);
      toast('PDF exportado');
    } catch {
      toast('Não foi possível exportar o PDF', 'error');
    }
  };

  const openReceive = (l: Row) => {
    const remaining = Math.max(0, Number(l.qty) - Number(l.received_qty ?? 0));
    form.setFieldsValue({ qty: remaining, location_id: settings.rows[0]?.default_location_id ?? locations.rows[0]?.id });
    attempt.current = crypto.randomUUID();
    setReceiving(l);
  };
  const submitReceive = async () => {
    const v = await form.validateFields();
    const l = receiving!;
    const res = await run('receive_draft_line', { line_id: l.id, item_id: l.item_id, qty: v.qty, location_id: v.location_id }, { success: 'Recebimento registrado', flushAlerts: true, refetch: refresh });
    if (res) {
      setReceiving(null);
      // One key per receive dialog: a retry of the same receipt cannot double-bill, and two receipts never share a key.
      const amount = Math.round(Number(v.qty) * Number(l.unit_price_minor ?? 0));
      if (amount > 0 && d.supplier)
        await run('billing.bill_receipt_v1', { source_key: `rcv:${attempt.current}`, supplier: String(d.supplier), document: String(d.number), due_date: receiptDueDate(d.payment_terms), amount_minor: amount, currency: currency }, { success: 'Conta a pagar lançada', key: 'bill_receipt' });
    }
  };

  const qtyCell = (l: Row) => {
    const key = String(l.id);
    const lock = l.qty_locked ? (
      <Tooltip title="Quantidade definida manualmente; a reposição automática não a altera">
        <LockOutlined style={{ color: token.colorWarning }} aria-label="Quantidade manual" />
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
        addonAfter={String(l.uom ?? '') || undefined}
        style={{ width: 120 }}
        aria-label={`Quantidade de ${String(l.sku)}`}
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
        Receber
      </Button>
    ) : null;

  const actions = (
    <>
      <Button icon={<DownloadOutlined />} onClick={exportCsv} disabled={!lines.rows.length}>CSV</Button>
      <Button icon={<FilePdfOutlined />} onClick={exportPdf} disabled={!lines.rows.length}>PDF</Button>
      {CANCELLABLE.includes(status) && (
        <Popconfirm title="Cancelar esta minuta?" description="Ela deixa de contar como “a receber”." okText="Cancelar minuta" okButtonProps={{ danger: true }} cancelText="Voltar" onConfirm={() => act('cancel_purchase_draft', 'Minuta cancelada')}>
          <Button danger type="text" icon={<StopOutlined />} loading={busy === 'cancel_purchase_draft'}>Cancelar</Button>
        </Popconfirm>
      )}
      {status === 'draft' && (
        <Button type="primary" icon={<CheckOutlined />} loading={busy === 'approve_purchase_draft'} disabled={!d.supplier_id || !lines.rows.length} onClick={() => act('approve_purchase_draft', 'Minuta aprovada')}>
          Aprovar
        </Button>
      )}
      {status === 'approved' && (
        <Popconfirm title="Enviar ao fornecedor?" description="Os contatos que recebem minutas serão notificados por e-mail." okText="Enviar" cancelText="Voltar" onConfirm={() => act('send_purchase_draft', 'Minuta enviada ao fornecedor')}>
          <Button type="primary" icon={<SendOutlined />} loading={busy === 'send_purchase_draft'}>Enviar ao fornecedor</Button>
        </Popconfirm>
      )}
    </>
  );

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 24, padding: '14px 18px', borderTop: `1px solid ${token.colorBorderSecondary}` }}>
      <span style={{ color: token.colorTextSecondary }}>Total da minuta</span>
      <b style={{ ...tabular, fontSize: 16 }}>{money(d.total_minor)}</b>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
      {mobile && <PageHeader back={{ to: '/minutas', label: 'Minutas' }} title={String(d.number)} />}
      <Panel>
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div>
            {!mobile && <div style={{ fontSize: 20, fontWeight: 650, letterSpacing: '-0.01em', ...tabular }}>Minuta {String(d.number)}</div>}
            <div style={{ display: 'flex', gap: 6, marginTop: mobile ? 0 : 6, flexWrap: 'wrap' }}>
              <Pill tone={st.tone}>{st.label}</Pill>
              <Pill tone="neutral" dot={false}>{DRAFT_ORIGIN[String(d.origin)] ?? String(d.origin ?? 'Manual')}</Pill>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>{actions}</div>
        </div>
        {status === 'draft' && !d.supplier_id && (
          <Alert style={{ marginTop: 16 }} type="warning" showIcon message="Minuta sem fornecedor" description="Defina um fornecedor preferido nos itens para poder aprovar." />
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16, marginTop: 18, paddingTop: 16, borderTop: `1px solid ${token.colorBorderSecondary}` }}>
          <Field label="Fornecedor">{d.supplier_id ? <Link to={`/fornecedores/${String(d.supplier_id)}`}>{String(d.supplier)}</Link> : <span style={{ color: token.colorWarning }}>Sem fornecedor</span>}</Field>
          <Field label="Condição de pagamento">{d.payment_terms ? String(d.payment_terms) : '—'}</Field>
          <Field label="Previsão de entrega">{d.expected_on ? formatDate(d.expected_on) : '—'}</Field>
          <Field label="Total">
            <span style={{ ...tabular, fontSize: 18 }}>{money(d.total_minor)}</span>
            <span style={{ display: 'block', fontSize: 12, fontWeight: 400, color: token.colorTextTertiary }}>
              {lines.rows.length} {lines.rows.length === 1 ? 'item' : 'itens'} · {currency}
            </span>
          </Field>
        </div>
      </Panel>

      <Panel title={`Itens · ${lines.rows.length}`} padded={false}>
        {lines.rows.length === 0 ? (
          <EmptyState title="Minuta sem itens" description="Itens entram aqui quando um alerta é disparado para este fornecedor." />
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
                        {r && <Pill tone={r.tone}>{r.label}</Pill>}
                      </div>
                    </div>
                    <b style={{ ...tabular, whiteSpace: 'nowrap' }}>{money(l.line_total_minor)}</b>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    {qtyCell(l)}
                    <span style={{ ...tabular, fontSize: 12.5, color: token.colorTextSecondary }}>× {money(l.unit_price_minor)}</span>
                  </div>
                  {RECEIVABLE.includes(status) && (
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                      <span style={{ fontSize: 12.5 }}>Recebido {receivedCell(l)}</span>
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
              { title: 'Motivo', dataIndex: 'reason', width: 150, render: (v: string) => (LINE_REASON[v] ? <Pill tone={LINE_REASON[v].tone}>{LINE_REASON[v].label}</Pill> : '—') },
              { title: 'Sugerido', dataIndex: 'qty_suggested', align: 'right', width: 90, render: (v) => <span style={{ ...tabular, color: token.colorTextSecondary }}>{v == null ? '—' : formatQty(Number(v))}</span> },
              { title: 'Quantidade', key: 'qty', align: 'right', width: 170, render: (_, l) => qtyCell(l) },
              ...(RECEIVABLE.includes(status) || status === 'received' ? [{ title: 'Recebido', key: 'rec', align: 'right' as const, width: 110, render: (_: unknown, l: Row) => receivedCell(l) }] : []),
              { title: 'Preço unit.', dataIndex: 'unit_price_minor', align: 'right', width: 120, render: (v) => <span style={tabular}>{money(v)}</span> },
              { title: 'Total', dataIndex: 'line_total_minor', align: 'right', width: 130, render: (v) => <b style={tabular}>{money(v)}</b> },
              ...(RECEIVABLE.includes(status) ? [{ title: '', key: 'act', align: 'right' as const, width: 110, render: (_: unknown, l: Row) => receiveBtn(l) }] : []),
            ]}
          />
        )}
        {lines.rows.length > 0 && footer}
      </Panel>

      {d.notes ? (
        <Panel title="Observações para o fornecedor">
          <div style={{ whiteSpace: 'pre-wrap' }}>{String(d.notes)}</div>
        </Panel>
      ) : null}
      <div style={{ fontSize: 12, color: token.colorTextTertiary }}>
        Sugerido = faltas abertas + (mínimo − disponível − a receber), arredondado para o lote mínimo e a embalagem do fornecedor.
      </div>

      <Modal
        open={Boolean(receiving)}
        title={receiving ? `Receber ${String(receiving.sku)}` : ''}
        okText="Registrar recebimento"
        cancelText="Cancelar"
        onOk={submitReceive}
        onCancel={() => setReceiving(null)}
        confirmLoading={busy === 'receive_draft_line'}
        forceRender
      >
        <Form form={form} layout="vertical" requiredMark={false} style={{ marginTop: 12 }}>
          <Form.Item name="qty" label="Quantidade recebida" rules={[{ required: true, message: 'Informe a quantidade' }, { type: 'number', min: 0.0001, message: 'Deve ser maior que zero' }]}>
            <InputNumber style={{ width: '100%' }} addonAfter={receiving?.uom ? String(receiving.uom) : undefined} />
          </Form.Item>
          <Form.Item name="location_id" label="Local de destino" rules={[{ required: true, message: 'Escolha o local' }]}>
            <Select options={locations.rows.map((l) => ({ value: l.id, label: l.name }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
