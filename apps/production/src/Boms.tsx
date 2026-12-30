import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { t } from './i18n';
import { Button, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm, Select, Spin, Table, Tag, Tooltip } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { query, toast, useQuery } from '@flutics/sdk';
import { run } from './kit/backend';
import { brl } from './kit/charts';
import { Panel } from './kit/workspace';
import {
  estimateMaterialCost,
  formatQty,
  materialAvailability,
  normSku,
  parseComponentQty,
  requiredMaterials,
  type BomComponent,
  type BomRow,
  type BomSnapshot,
  type MaterialAvailRow,
  type StockAvailRow,
} from './bom';
import type { OrderRow } from './model';

type ItemStockRow = StockAvailRow & { item_id: string; name: string; uom: string };

async function skusExistInInventory(skus: string[]): Promise<{ ok: boolean; lookupFailed: boolean }> {
  const wanted = [...new Set(skus.map(normSku).filter(Boolean))];
  if (!wanted.length) return { ok: true, lookupFailed: false };
  try {
    for (const sku of skus) {
      const t = sku.trim();
      if (!t) continue;
      const res = await query<ItemStockRow>('item_stock', { q: t });
      const hit = res.rows.some((r) => normSku(r.sku) === normSku(t));
      if (!hit) return { ok: false, lookupFailed: false };
    }
    return { ok: true, lookupFailed: false };
  } catch {
    return { ok: true, lookupFailed: true };
  }
}

function ItemSkuSelect({ value, onChange, onPick, disabled }: {
  value: string;
  onChange: (sku: string) => void;
  onPick?: (row: ItemStockRow) => void;
  disabled?: boolean;
}) {
  const [q, setQ] = useState(value);
  useEffect(() => { setQ(value); }, [value]);
  const stockQ = useQuery<ItemStockRow>('item_stock', { q: q.trim() || undefined });
  const showUnknown = !!value.trim() && !stockQ.loading && !stockQ.error
    && normSku(q) === normSku(value)
    && !stockQ.rows.some((r) => normSku(r.sku) === normSku(value));
  const options = useMemo(() => {
    const opts = stockQ.rows.map((r) => ({ value: r.sku, label: `${r.sku} · ${r.name}` }));
    for (const t of [value.trim(), q.trim()].filter(Boolean)) {
      if (!opts.some((o) => normSku(o.value) === normSku(t))) {
        opts.unshift({ value: t, label: t });
      }
    }
    return opts;
  }, [stockQ.rows, value, q]);
  return (
    <span>
      <Select
        showSearch
        allowClear
        filterOption={false}
        disabled={disabled}
        placeholder="SKU"
        style={{ width: '100%' }}
        value={value.trim() || undefined}
        searchValue={q}
        onSearch={setQ}
        onChange={(v) => onChange(v ?? '')}
        onSelect={(v) => {
          const row = stockQ.rows.find((r) => r.sku === v);
          if (row) onPick?.(row);
        }}
        notFoundContent={stockQ.loading ? <Spin size="small" /> : null}
        options={options}
        aria-label="SKU"
      />
      {showUnknown && <Tag color="warning" style={{ marginTop: 4 }}>{t('SKU not found')}</Tag>}
    </span>
  );
}

function materialStatusTag(row: MaterialAvailRow) {
  if (row.status === 'short') return <Tag color="error">{t('Missing {{qty}}', { qty: formatQty(row.short) })}</Tag>;
  if (row.status === 'missing_sku') return <Tag>{t('no SKU')}</Tag>;
  if (row.status === 'unknown_sku') return <Tag color="warning">{t('SKU not found')}</Tag>;
  return null;
}

function MaterialsAvailabilityTable({ required, stockRows, loading, estCost }: {
  required: ReturnType<typeof requiredMaterials>;
  stockRows: StockAvailRow[];
  loading?: boolean;
  estCost?: number;
}) {
  const rows = useMemo(() => materialAvailability(required, stockRows), [required, stockRows]);
  if (!required.length) return null;
  return (
    <>
      <Table size="small" pagination={false} loading={loading} rowKey={(_, i) => String(i)} dataSource={rows}
        columns={[
          { title: 'SKU', dataIndex: 'sku', width: 88 },
          { title: t('Material'), dataIndex: 'name' },
          { title: t('Qty'), dataIndex: 'qty', width: 72, render: (v: number) => formatQty(v) },
          { title: t('Un.'), dataIndex: 'uom', width: 48 },
          { title: t('Available'), width: 88, render: (_: unknown, r: MaterialAvailRow) => (r.available != null ? formatQty(r.available) : '—') },
          { title: t('Missing'), width: 88, render: (_: unknown, r: MaterialAvailRow) => (r.short > 0 ? formatQty(r.short) : '—') },
          { title: ' ', width: 140, render: (_: unknown, r: MaterialAvailRow) => materialStatusTag(r) },
        ]} />
      {estCost != null && <p className="k-muted" style={{ marginTop: 8 }}>{t('Estimated material cost: {{value}}', { value: brl(estCost) })}</p>}
    </>
  );
}

type CompDraft = { key: string; name: string; sku: string; qty: string; uom: string };

const emptyComp = (): CompDraft => ({ key: crypto.randomUUID(), name: '', sku: '', qty: '', uom: '' });

function parseComponents(raw: BomComponent[]): CompDraft[] {
  return raw.map((c) => ({
    key: crypto.randomUUID(),
    name: c.name ?? '',
    sku: c.sku ?? '',
    qty: String(c.qty ?? '').replace('.', ','),
    uom: c.uom ?? '',
  }));
}

function buildComponents(rows: CompDraft[]): BomComponent[] | null {
  const out: BomComponent[] = [];
  for (const r of rows) {
    const name = r.name.trim();
    const qty = parseComponentQty(r.qty);
    if (!name || !(qty > 0)) return null;
    const line: BomComponent = { name, qty };
    const sku = r.sku.trim();
    const uom = r.uom.trim();
    if (sku) line.sku = sku;
    if (uom) line.uom = uom;
    out.push(line);
  }
  return out.length ? out : null;
}

export function BomFormModal({ open, initial, onClose, onSaved }: {
  open: boolean;
  initial?: BomRow | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [product, setProduct] = useState('');
  const [sku, setSku] = useState('');
  const [outputQty, setOutputQty] = useState<string>('1');
  const [comps, setComps] = useState<CompDraft[]>([emptyComp()]);
  const [busy, setBusy] = useState(false);
  const reset = (row?: BomRow | null) => {
    setProduct(row?.product ?? '');
    setSku(row?.sku ?? '');
    setOutputQty(row ? String(row.output_qty) : '1');
    setComps(row?.components?.length ? parseComponents(row.components) : [emptyComp()]);
  };
  useEffect(() => { if (open) reset(initial); }, [open, initial?.id]);

  const submit = async () => {
    if (busy) return;
    const p = product.trim();
    const oq = parseComponentQty(outputQty);
    const components = buildComponents(comps);
    const issues: string[] = [];
    if (!p) issues.push(t('enter the product'));
    if (!(oq >= 0.001)) issues.push(t('enter the quantity per batch (minimum 0.001)'));
    if (!components) issues.push(t('add at least one material with a name and quantity greater than zero'));
    if (issues.length) {
      toast(t('Could not save: {{issues}}.', { issues: issues.join('; ') }), 'error');
      return;
    }
    const skuList = [sku, ...comps.map((c) => c.sku)].filter((s) => s.trim());
    const inv = await skusExistInInventory(skuList);
    if (!inv.lookupFailed && !inv.ok) {
      toast(t('Could not save: one or more SKUs do not exist in Inventory.'), 'error');
      return;
    }
    setBusy(true);
    const id = initial?.id ?? crypto.randomUUID();
    const ok = await run('save_bom', {
      id,
      product: p,
      sku: sku.trim() || null,
      output_qty: oq,
      components,
    }, initial ? t('List updated') : t('List created'));
    setBusy(false);
    if (ok) { onSaved(); onClose(); }
  };

  return (
    <Modal
      title={initial ? t('Edit bill of materials') : t('New bill of materials')}
      open={open}
      onCancel={onClose}
      onOk={submit}
      okText={initial ? t('Save') : t('Create')}
      cancelText={t('Cancel')}
      confirmLoading={busy}
      destroyOnClose
      width={640}
    >
      <p className="k-muted" style={{ marginBottom: 12 }}>{t('Component quantities refer to a batch that produces the output quantity shown below.')}</p>
      <Form layout="vertical" onFinish={submit}>
        <Form.Item label={t('Product')} required>
          <Input value={product} onChange={(e) => setProduct(e.target.value)} maxLength={240} aria-label={t('Product')} />
        </Form.Item>
        <Form.Item label={t('Product SKU')}>
          <ItemSkuSelect value={sku} onChange={setSku} disabled={busy} />
        </Form.Item>
        <Form.Item label={t('Quantity per batch')} required>
          <InputNumber style={{ width: '100%' }} min={0.001} step={1} decimalSeparator="," value={outputQty === '' ? null : Number(outputQty)} onChange={(v) => setOutputQty(v == null ? '' : String(v))} aria-label={t('Quantity per batch')} />
        </Form.Item>
        <Form.Item label={t('Components')} required>
          <div className="pr-bom-rows">
            {comps.map((c, i) => (
              <div key={c.key} className="pr-bom-row">
                <Input placeholder={t('Material')} value={c.name} onChange={(e) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))} aria-label={t('Material {{n}} name', { n: i + 1 })} />
                <ItemSkuSelect
                  value={c.sku}
                  disabled={busy}
                  onChange={(v) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, sku: v } : x)))}
                  onPick={(row) => setComps((xs) => xs.map((x) => (x.key === c.key ? {
                    ...x,
                    sku: row.sku,
                    name: x.name.trim() ? x.name : row.name,
                    uom: x.uom.trim() ? x.uom : row.uom,
                  } : x)))}
                />
                <Input placeholder={t('Qty')} value={c.qty} onChange={(e) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, qty: e.target.value } : x)))} aria-label={t('Quantity {{n}}', { n: i + 1 })} />
                <Input placeholder={t('Un.')} value={c.uom} onChange={(e) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, uom: e.target.value } : x)))} aria-label={t('Unit {{n}}', { n: i + 1 })} />
                <Button type="text" danger icon={<DeleteOutlined />} disabled={comps.length <= 1 || busy} onClick={() => setComps((xs) => xs.filter((x) => x.key !== c.key))} aria-label={t('Remove component {{n}}', { n: i + 1 })} />
              </div>
            ))}
          </div>
          <Button type="dashed" icon={<PlusOutlined />} onClick={() => setComps((xs) => [...xs, emptyComp()])} disabled={busy || comps.length >= 100}>{t('Add material')}</Button>
        </Form.Item>
      </Form>
    </Modal>
  );
}

export function OrderFromBomModal({ open, boms, firstStage, initialBomId, onClose, onCreated }: {
  open: boolean;
  boms: BomRow[];
  firstStage: string;
  initialBomId?: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [bomId, setBomId] = useState<string | undefined>();
  const [title, setTitle] = useState('');
  const [qty, setQty] = useState<number | null>(1);
  const [due, setDue] = useState<dayjs.Dayjs | null>(null);
  const [busy, setBusy] = useState(false);
  const bom = boms.find((b) => b.id === bomId);
  const preview = useMemo(() => (bom && qty && qty >= 1 ? requiredMaterials(bom as BomSnapshot, qty) : []), [bom, qty]);
  const stockQ = useQuery<StockAvailRow>('bom_stock', { bom_id: bomId }, { enabled: open && !!bomId });
  const estCost = useMemo(
    () => (preview.length ? estimateMaterialCost(preview, stockQ.rows) : undefined),
    [preview, stockQ.rows],
  );

  useEffect(() => {
    if (!open) return;
    const pick = initialBomId ?? boms[0]?.id;
    setBomId(pick);
    const row = boms.find((b) => b.id === pick);
    setTitle(row?.product ?? '');
    setQty(1);
    setDue(null);
  }, [open, initialBomId]);

  const submit = async () => {
    if (!bomId || !title.trim() || !(qty && qty >= 1) || busy) return;
    setBusy(true);
    const ok = await run('create_work_order', {
      title: title.trim(),
      qty,
      stage: firstStage,
      bom_id: bomId,
      due_date: due ? due.format('YYYY-MM-DD') : undefined,
      client_ref: crypto.randomUUID(),
    }, t('Work order created'));
    setBusy(false);
    if (ok) { onCreated(); onClose(); }
  };

  return (
    <Modal title={t('Work order from bill of materials')} open={open} onCancel={onClose} onOk={submit} okText={t('Create order')} cancelText={t('Cancel')} confirmLoading={busy} destroyOnClose>
      <Form layout="vertical">
        <Form.Item label={t('Bill of materials')} required>
          <Select
            value={bomId}
            options={boms.map((b) => ({ value: b.id, label: b.sku ? `${b.product} · ${b.sku}` : b.product }))}
            onChange={(v) => {
              const prev = boms.find((b) => b.id === bomId);
              setBomId(v);
              const row = boms.find((b) => b.id === v);
              if (row) setTitle((t) => (!t.trim() || (prev && t === prev.product) ? row.product : t));
            }}
            aria-label={t('Bill of materials')}
          />
        </Form.Item>
        <Form.Item label={t('Title')} required><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={240} aria-label={t('Work order title')} /></Form.Item>
        <Form.Item label={t('Planned quantity')} required>
          <InputNumber min={1} precision={0} style={{ width: '100%' }} value={qty} onChange={setQty} aria-label={t('Planned quantity')} />
        </Form.Item>
        <Form.Item label={t('Due date')}><DatePicker style={{ width: '100%' }} value={due} onChange={setDue} format="DD/MM/YYYY" aria-label={t('Due date')} /></Form.Item>
        {!!preview.length && (
          <Form.Item label={t('Required materials (scaled)')}>
            <MaterialsAvailabilityTable required={preview} stockRows={stockQ.rows} loading={stockQ.loading} estCost={estCost} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

export function BomMaterialsPanel({ snapshot, orderQty, workOrderId }: { snapshot?: BomSnapshot | null; orderQty: number; workOrderId?: string }) {
  const rows = requiredMaterials(snapshot ?? undefined, orderQty);
  const stockQ = useQuery<StockAvailRow>('bom_stock', { work_order_id: workOrderId }, { enabled: !!workOrderId && !!rows.length });
  const estCost = useMemo(() => (rows.length ? estimateMaterialCost(rows, stockQ.rows) : undefined), [rows, stockQ.rows]);
  if (!rows.length) return null;
  return (
    <div className="pr-wo-bom">
      <p><strong>{t('Required materials')}</strong> <span className="k-muted">{t('(for {{qty}} un.; component quantities are per batch of {{batch}} un.)', { qty: orderQty, batch: formatQty(Number(snapshot?.output_qty ?? 0)) })}</span></p>
      <MaterialsAvailabilityTable required={rows} stockRows={stockQ.rows} loading={stockQ.loading} estCost={estCost} />
    </div>
  );
}

export function WorkOrderBomSelect({ row, boms, locked, onChanged }: {
  row: OrderRow;
  boms: BomRow[];
  locked: boolean;
  onChanged: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const hasBoms = boms.length > 0;
  const snap = row.bom as BomSnapshot | null;
  if (!hasBoms && !snap) return null;

  const options = [
    ...boms.map((b) => ({ value: b.id, label: b.sku ? `${b.product} · ${b.sku}` : b.product })),
    ...(row.bom_id && snap && !boms.some((b) => b.id === row.bom_id)
      ? [{ value: row.bom_id, label: snap.sku ? `${snap.product} · ${snap.sku} ${t('(removed)')}` : `${snap.product} ${t('(removed)')}` }]
      : []),
  ];

  const value = row.bom_id ?? undefined;

  const change = async (v: string | null | undefined) => {
    if (locked || busy) return;
    setBusy(true);
    const ok = await run('update_work_order', { id: row.id, bom_id: v ?? null });
    setBusy(false);
    if (ok) onChanged();
  };

  return (
    <div className="pr-wo-bom" style={{ marginTop: 12 }}>
      <label className="k-field-label" htmlFor="wo-bom-select">{t('Bill of materials')}</label>
      <Select
        id="wo-bom-select"
        allowClear
        placeholder={t('Select a bill of materials')}
        style={{ width: '100%' }}
        disabled={locked || busy}
        value={value}
        options={options}
        onChange={(v) => change(v)}
        aria-label={t('Bill of materials')}
      />
      <BomMaterialsPanel snapshot={snap ?? undefined} orderQty={Number(row.qty) || 0} workOrderId={row.id} />
    </div>
  );
}

export function BomsPanel({ boms, loading, error, refetch, firstStage, onOrderCreated }: {
  boms: BomRow[];
  loading: boolean;
  error: unknown;
  refetch: () => unknown;
  firstStage: string;
  onOrderCreated: () => void;
}) {
  const [edit, setEdit] = useState<BomRow | null | undefined>(undefined);
  const [orderBom, setOrderBom] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);

  const cols = [
    {
      key: 'info',
      render: (_: unknown, r: BomRow) => {
        const sku = r.sku?.trim();
        const k = r.components?.length ?? 0;
        const meta = [sku, t('yields {{qty}}', { qty: formatQty(Number(r.output_qty)) }), k === 1 ? t('{{n}} material', { n: k }) : t('{{n}} materials', { n: k })].filter(Boolean).join(' · ');
        return (
          <div>
            <div style={{ fontWeight: 600, whiteSpace: 'normal', wordBreak: 'break-word' }}>{r.product}</div>
            <div className="k-muted" style={{ fontSize: 12 }}>{meta}</div>
          </div>
        );
      },
    },
    {
      key: 'act',
      render: (_: unknown, r: BomRow) => (
        <span className="k-btns" style={{ flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          <Button size="small" onClick={() => { setOrderBom(r.id); }}>{t('Create order')}</Button>
          <Tooltip title={t('Edit')}><Button type="text" size="small" icon={<EditOutlined />} onClick={() => setEdit(r)} aria-label={t('Edit {{name}}', { name: r.product })} /></Tooltip>
          <Popconfirm title={t('Delete bill of materials?')} okText={t('Delete')} cancelText={t('Cancel')} onConfirm={async () => {
            setBusy(true);
            if (await run('delete_bom', { id: r.id }, t('List removed'))) await refetch();
            setBusy(false);
          }}>
            <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={busy} aria-label={t('Delete {{name}}', { name: r.product })} />
          </Popconfirm>
        </span>
      ),
    },
  ];

  return (
    <Panel title={t('Bill of Materials (BOM)')} extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setEdit(null)}>{t('New list')}</Button>}>
      {!!error && <p className="k-muted">{t('Could not load the lists.')} <Button size="small" onClick={() => refetch()}>{t('Retry')}</Button></p>}
      {!error && !loading && !boms.length && <Empty description={t('No lists yet.')} />}
      {!!boms.length && <Table size="small" rowKey="id" loading={loading} pagination={false} dataSource={boms} columns={cols} tableLayout="fixed" showHeader={false} />}
      <BomFormModal open={edit !== undefined} initial={edit ?? undefined} onClose={() => setEdit(undefined)} onSaved={() => refetch()} />
      <OrderFromBomModal open={!!orderBom} boms={boms} firstStage={firstStage} initialBomId={orderBom} onClose={() => setOrderBom(undefined)} onCreated={onOrderCreated} />
    </Panel>
  );
}

export function OrdersBomToolbar({ boms, firstStage, onCreated, children }: {
  boms: BomRow[];
  firstStage: string;
  onCreated: () => void;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  if (!boms.length) return <>{children}</>;
  return (
  <>
    {children}
    <Button onClick={() => setOpen(true)}>{t('Order from BOM')}</Button>
    <OrderFromBomModal open={open} boms={boms} firstStage={firstStage} onClose={() => setOpen(false)} onCreated={onCreated} />
  </>
  );
}
