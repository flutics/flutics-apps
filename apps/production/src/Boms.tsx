import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button, DatePicker, Empty, Form, Input, InputNumber, Modal, Popconfirm, Select, Table, Tooltip } from 'antd';
import { DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { toast } from '@flutics/sdk';
import { run } from './kit/backend';
import { Panel } from './kit/workspace';
import { formatQty, parseComponentQty, requiredMaterials, type BomComponent, type BomRow, type BomSnapshot } from './bom';
import type { OrderRow } from './model';

type CompDraft = { key: string; name: string; sku: string; qty: string; uom: string };

const emptyComp = (): CompDraft => ({ key: crypto.randomUUID(), name: '', sku: '', qty: '', uom: '' });

function parseComponents(raw: BomComponent[]): CompDraft[] {
  return raw.map((c) => ({
    key: crypto.randomUUID(),
    name: c.name ?? '',
    sku: c.sku ?? '',
    qty: String(c.qty ?? ''),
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
    if (!p) issues.push('informe o produto');
    if (!(oq >= 0.001)) issues.push('informe a quantidade por lote (mínimo 0,001)');
    if (!components) issues.push('adicione ao menos um material com nome e quantidade maior que zero');
    if (issues.length) {
      toast(`Não foi possível salvar: ${issues.join('; ')}.`, 'error');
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
    }, initial ? 'Lista atualizada' : 'Lista criada');
    setBusy(false);
    if (ok) { onSaved(); onClose(); }
  };

  return (
    <Modal
      title={initial ? 'Editar lista de materiais' : 'Nova lista de materiais'}
      open={open}
      onCancel={onClose}
      onOk={submit}
      okText={initial ? 'Salvar' : 'Criar'}
      cancelText="Cancelar"
      confirmLoading={busy}
      destroyOnClose
      width={640}
    >
      <p className="k-muted" style={{ marginBottom: 12 }}>As quantidades dos componentes referem-se a um lote que produz a quantidade de saída indicada abaixo.</p>
      <Form layout="vertical" onFinish={submit}>
        <Form.Item label="Produto" required>
          <Input value={product} onChange={(e) => setProduct(e.target.value)} maxLength={240} aria-label="Produto" />
        </Form.Item>
        <Form.Item label="SKU do produto">
          <Input value={sku} onChange={(e) => setSku(e.target.value)} maxLength={64} aria-label="SKU do produto" />
        </Form.Item>
        <Form.Item label="Quantidade por lote" required>
          <InputNumber style={{ width: '100%' }} min={0.001} step={1} decimalSeparator="," value={outputQty === '' ? null : Number(outputQty)} onChange={(v) => setOutputQty(v == null ? '' : String(v))} aria-label="Quantidade por lote" />
        </Form.Item>
        <Form.Item label="Componentes" required>
          <div className="pr-bom-rows">
            {comps.map((c, i) => (
              <div key={c.key} className="pr-bom-row">
                <Input placeholder="Material" value={c.name} onChange={(e) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, name: e.target.value } : x)))} aria-label={`Nome do material ${i + 1}`} />
                <Input placeholder="SKU" value={c.sku} onChange={(e) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, sku: e.target.value } : x)))} aria-label={`SKU ${i + 1}`} />
                <Input placeholder="Qtd" value={c.qty} onChange={(e) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, qty: e.target.value } : x)))} aria-label={`Quantidade ${i + 1}`} />
                <Input placeholder="Un." value={c.uom} onChange={(e) => setComps((xs) => xs.map((x) => (x.key === c.key ? { ...x, uom: e.target.value } : x)))} aria-label={`Unidade ${i + 1}`} />
                <Button type="text" danger icon={<DeleteOutlined />} disabled={comps.length <= 1 || busy} onClick={() => setComps((xs) => xs.filter((x) => x.key !== c.key))} aria-label={`Remover componente ${i + 1}`} />
              </div>
            ))}
          </div>
          <Button type="dashed" icon={<PlusOutlined />} onClick={() => setComps((xs) => [...xs, emptyComp()])} disabled={busy || comps.length >= 100}>Adicionar material</Button>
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
    }, 'Ordem criada');
    setBusy(false);
    if (ok) { onCreated(); onClose(); }
  };

  return (
    <Modal title="Ordem a partir da lista de materiais" open={open} onCancel={onClose} onOk={submit} okText="Criar ordem" cancelText="Cancelar" confirmLoading={busy} destroyOnClose>
      <Form layout="vertical">
        <Form.Item label="Lista de materiais" required>
          <Select
            value={bomId}
            options={boms.map((b) => ({ value: b.id, label: b.sku ? `${b.product} · ${b.sku}` : b.product }))}
            onChange={(v) => {
              const prev = boms.find((b) => b.id === bomId);
              setBomId(v);
              const row = boms.find((b) => b.id === v);
              if (row) setTitle((t) => (!t.trim() || (prev && t === prev.product) ? row.product : t));
            }}
            aria-label="Lista de materiais"
          />
        </Form.Item>
        <Form.Item label="Título" required><Input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={240} aria-label="Título da ordem" /></Form.Item>
        <Form.Item label="Quantidade planejada" required>
          <InputNumber min={1} precision={0} style={{ width: '100%' }} value={qty} onChange={setQty} aria-label="Quantidade planejada" />
        </Form.Item>
        <Form.Item label="Prazo"><DatePicker style={{ width: '100%' }} value={due} onChange={setDue} format="DD/MM/YYYY" aria-label="Prazo" /></Form.Item>
        {!!preview.length && (
          <Form.Item label="Materiais necessários (escala)">
            <Table size="small" pagination={false} rowKey={(_, i) => String(i)} dataSource={preview}
              columns={[
                { title: 'SKU', dataIndex: 'sku', width: 88 },
                { title: 'Material', dataIndex: 'name' },
                { title: 'Qtd', dataIndex: 'qty', width: 72, render: (v: number) => formatQty(v) },
                { title: 'Un.', dataIndex: 'uom', width: 56 },
              ]} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}

export function BomMaterialsPanel({ snapshot, orderQty }: { snapshot?: BomSnapshot | null; orderQty: number }) {
  const rows = requiredMaterials(snapshot ?? undefined, orderQty);
  if (!rows.length) return null;
  return (
    <div className="pr-wo-bom">
      <p><strong>Materiais necessários</strong> <span className="k-muted">(para {orderQty} un.; quantidades do componente são por lote de {formatQty(Number(snapshot?.output_qty ?? 0))} un.)</span></p>
      <Table size="small" pagination={false} rowKey={(_, i) => String(i)} dataSource={rows}
        columns={[
          { title: 'SKU', dataIndex: 'sku', width: 72 },
          { title: 'Material', dataIndex: 'name' },
          { title: 'Qtd', dataIndex: 'qty', width: 72, render: (v: number) => formatQty(v) },
          { title: 'Un.', dataIndex: 'uom', width: 48 },
        ]} />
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
      ? [{ value: row.bom_id, label: snap.sku ? `${snap.product} · ${snap.sku} (removida)` : `${snap.product} (removida)` }]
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
      <label className="k-field-label" htmlFor="wo-bom-select">Lista de materiais</label>
      <Select
        id="wo-bom-select"
        allowClear
        placeholder="Selecione uma lista"
        style={{ width: '100%' }}
        disabled={locked || busy}
        value={value}
        options={options}
        onChange={(v) => change(v)}
        onClear={() => change(null)}
        aria-label="Lista de materiais"
      />
      <BomMaterialsPanel snapshot={snap ?? undefined} orderQty={Number(row.qty) || 0} />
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
        const meta = [sku, `rende ${formatQty(Number(r.output_qty))}`, `${k} ${k === 1 ? 'material' : 'materiais'}`].filter(Boolean).join(' · ');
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
          <Button size="small" onClick={() => { setOrderBom(r.id); }}>Criar ordem</Button>
          <Tooltip title="Editar"><Button type="text" size="small" icon={<EditOutlined />} onClick={() => setEdit(r)} aria-label={`Editar ${r.product}`} /></Tooltip>
          <Popconfirm title="Excluir lista?" okText="Excluir" cancelText="Cancelar" onConfirm={async () => {
            setBusy(true);
            if (await run('delete_bom', { id: r.id }, 'Lista removida')) await refetch();
            setBusy(false);
          }}>
            <Button type="text" size="small" danger icon={<DeleteOutlined />} disabled={busy} aria-label={`Excluir ${r.product}`} />
          </Popconfirm>
        </span>
      ),
    },
  ];

  return (
    <Panel title="Lista de Materiais (BOM)" extra={<Button type="primary" icon={<PlusOutlined />} onClick={() => setEdit(null)}>Nova lista</Button>}>
      {!!error && <p className="k-muted">Não foi possível carregar as listas. <Button size="small" onClick={() => refetch()}>Tentar de novo</Button></p>}
      {!error && !loading && !boms.length && <Empty description="Nenhuma lista cadastrada." />}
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
    <Button onClick={() => setOpen(true)}>Ordem por BOM</Button>
    <OrderFromBomModal open={open} boms={boms} firstStage={firstStage} onClose={() => setOpen(false)} onCreated={onCreated} />
  </>
  );
}