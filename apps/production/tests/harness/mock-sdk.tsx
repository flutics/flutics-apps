import { useEffect, useState, type ReactNode, type CSSProperties, type MouseEvent } from 'react';
import { message } from 'antd';

type Result<T> = { columns: { name: string; type: string }[]; rows: T[]; row_count: number; ms: number };

const listeners = new Set<() => void>();
function bump() { listeners.forEach((l) => l()); }

function initialRoute() {
  const hash = window.location.hash.replace(/^#/, '');
  const q = new URLSearchParams(window.location.search).get('route');
  const p = hash || q || '/overview';
  return { path: p.startsWith('/') ? p : `/${p}`, search: '' };
}

let route = initialRoute();

export function navigateApp(appPath = '/', search = '', replace = false) {
  route = { path: appPath, search };
  (window as unknown as { __route?: typeof route }).__route = route;
  if (!replace) window.history.pushState({}, '', `#${appPath}${search}`);
  listeners.forEach((l) => l());
}

export function useAppRoute() {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((x) => x + 1);
    listeners.add(l);
    return () => listeners.delete(l);
  }, []);
  return route;
}

function table<T>(rows: T[]): Result<T> {
  return { columns: [], rows, row_count: rows.length, ms: 1 };
}

const normSku = (s: string) => s.trim().toLowerCase();

type InvItem = {
  item_id: string;
  sku: string;
  name: string;
  uom: string;
  std_cost_minor: number;
  on_hand: number;
  reserved: number;
};

type BomRow = {
  id: string;
  product: string;
  sku: string | null;
  output_qty: number;
  components: { name: string; qty: number; sku?: string; uom?: string }[];
};

type WoRow = {
  id: string;
  client_ref: string;
  number: string | null;
  title: string;
  subtitle: string | null;
  stage: string;
  owner: string | null;
  owner_name: string | null;
  due_date: string | null;
  amount_minor: number;
  progress: number;
  flag: 'high' | 'normal' | 'low';
  tags: string[] | null;
  custom: Record<string, string> | null;
  product: string | null;
  station: string | null;
  qty: number;
  produced_qty: number;
  scrap_qty: number;
  sales_order_ref: string | null;
  sales_order_id: string | null;
  sales_order_line_id: string | null;
  customer: string | null;
  planned_start: string | null;
  planned_end: string | null;
  actual_start: string | null;
  actual_end: string | null;
  released_at: string | null;
  qc_at: string | null;
  bom_id: string | null;
  bom: BomRow extends never ? never : Record<string, unknown> | null;
  stock_synced_at: string | null;
  materials_cost_minor: number | null;
  labor_cost_minor: number | null;
  machine_cost_minor: number | null;
  overhead_cost_minor: number | null;
  cost_total_minor: number | null;
  unit_cost_minor: number | null;
  overdue: boolean;
};

type Movement = {
  number: string;
  kind: 'assembly_consume' | 'assembly_output';
  item_id: string;
  sku: string;
  name: string;
  qty: number;
  unit_cost_minor: number;
  reason: string;
  created_at: string;
};

const BOM_SEED_ID = 'b0m00000-0000-4000-8000-000000000001';

const db = {
  items: [
    { item_id: 'i-paraf-m8', sku: 'PARAF-M8', name: 'Parafuso M8', uom: 'un', std_cost_minor: 50, on_hand: 500, reserved: 0 },
    { item_id: 'i-chapa-ac', sku: 'CHAPA-AC', name: 'Chapa aço', uom: 'un', std_cost_minor: 10_000, on_hand: 3, reserved: 0 },
    { item_id: 'i-tinta-pu', sku: 'TINTA-PU', name: 'Tinta PU', uom: 'L', std_cost_minor: 2_000, on_hand: 40, reserved: 0 },
    { item_id: 'i-mesa-01', sku: 'MESA-01', name: 'Mesa industrial', uom: 'un', std_cost_minor: 0, on_hand: 0, reserved: 0 },
  ] as InvItem[],
  boms: [{
    id: BOM_SEED_ID,
    product: 'Mesa industrial',
    sku: 'MESA-01',
    output_qty: 1,
    components: [
      { name: 'Parafuso M8', qty: 8, sku: 'PARAF-M8', uom: 'un' },
      { name: 'Chapa aço', qty: 4, sku: 'CHAPA-AC', uom: 'un' },
      { name: 'Tinta PU', qty: 0.5, sku: 'TINTA-PU', uom: 'L' },
    ],
  }] as BomRow[],
  workOrders: [] as WoRow[],
  woEvents: [] as { id: string; work_order_id: string; kind: string; text: string | null; at: string; by_name: string | null }[],
  movements: [] as Movement[],
  seqOp: 1,
  seqMv: 1,
  downtime: [
    { cause: 'tool_change', minutes: 90 },
    { cause: 'material_shortage', minutes: 45 },
  ],
  stations: [
    { id: 'st1', name: 'Montagem', kind: 'montagem', status: 'idle', capacity_per_hour: 40, status_note: null, position: 0, order_title: null, qty: null, produced_qty: null },
  ],
};

const stages = [
  { id: 's1', key: 'planejada', label: 'Planejada', color: '#8B95A5', wip_limit: null, position: 0, is_done: false },
  { id: 's2', key: 'separacao', label: 'Separação de material', color: '#4C8DF6', wip_limit: null, position: 1, is_done: false },
  { id: 's3', key: 'producao', label: 'Em produção', color: '#F2A33A', wip_limit: 5, position: 2, is_done: false },
  { id: 's4', key: 'inspecao', label: 'Inspeção', color: '#A78BFA', wip_limit: 3, position: 3, is_done: false },
  { id: 's5', key: 'concluida', label: 'Concluída', color: '#2FBF71', wip_limit: null, position: 4, is_done: true },
  { id: 's6', key: 'cancelada', label: 'Cancelada', color: '#98A2B3', wip_limit: null, position: 5, is_done: true },
];

const actionCalls: { id: string; args: Record<string, unknown> }[] = [];
const postChains = new Map<string, Promise<void>>();

function avail(it: InvItem) {
  return Math.max(0, it.on_hand - it.reserved);
}

function itemBySku(sku: string) {
  return db.items.find((i) => normSku(i.sku) === normSku(sku));
}

function bomSnapshot(bom: BomRow) {
  return { product: bom.product, sku: bom.sku, output_qty: bom.output_qty, components: bom.components };
}

function fluticsErr(message: string, code?: string) {
  return Object.assign(new Error(message), { name: 'FluticsError', code });
}

function itemStockRows(q?: string) {
  const needle = (q ?? '').trim().toLowerCase();
  return db.items
    .filter((i) => !needle || i.sku.toLowerCase().includes(needle) || i.name.toLowerCase().includes(needle))
    .map((i) => ({
      item_id: i.item_id,
      sku: i.sku,
      name: i.name,
      uom: i.uom,
      std_cost_minor: i.std_cost_minor,
      on_hand: i.on_hand,
      available: avail(i),
    }));
}

function bomStockRows(args?: Record<string, unknown>) {
  let snap: { sku?: string | null; components: BomRow['components'] } | null = null;
  const woid = args?.work_order_id as string | undefined;
  const bomId = args?.bom_id as string | undefined;
  if (woid) {
    const wo = db.workOrders.find((w) => w.id === woid);
    if (wo?.bom) snap = wo.bom as typeof snap;
  } else if (bomId) {
    const b = db.boms.find((x) => x.id === bomId);
    if (b) snap = { sku: b.sku, components: b.components };
  }
  if (!snap) return [];
  const skus = new Set<string>();
  for (const c of snap.components) {
    if (c.sku?.trim()) skus.add(normSku(c.sku));
  }
  if (snap.sku?.trim()) skus.add(normSku(snap.sku));
  return itemStockRows().filter((r) => skus.has(normSku(r.sku))).map((r) => ({
    sku: r.sku,
    name: r.name,
    uom: r.uom,
    std_cost_minor: r.std_cost_minor,
    on_hand: r.on_hand,
    available: r.available,
  }));
}

function woMaterialsCost(woId: string) {
  const reason = `OP ${woId}`;
  return db.movements
    .filter((m) => m.kind === 'assembly_consume' && m.reason === reason)
    .reduce((s, m) => s + Math.round(m.qty * m.unit_cost_minor), 0);
}

function woMovements(woId: string) {
  const reason = `OP ${woId}`;
  return db.movements
    .filter((m) => m.reason === reason)
    .map((m) => ({
      number: m.number,
      kind: m.kind,
      item_id: m.item_id,
      sku: m.sku,
      name: m.name,
      qty: m.qty,
      unit_cost_minor: m.unit_cost_minor,
      created_at: m.created_at,
    }));
}

async function postWorkOrderStock(ref: string, lines: { sku: string; qty: number; kind: 'consume' | 'output' }[]) {
  const prev = postChains.get(ref) ?? Promise.resolve();
  let resolve!: () => void;
  const gate = new Promise<void>((r) => { resolve = r; });
  postChains.set(ref, prev.then(() => gate));
  await prev;

  try {
    const reason = `OP ${ref}`;
    if (db.movements.some((m) => m.reason === reason)) return table([]);

    for (const line of lines) {
      const it = itemBySku(line.sku);
      if (!it) throw fluticsErr('Algum SKU não existe no Estoque ou não há saldo suficiente.', 'STOCK_REJECTED');
      if (line.kind === 'consume' && avail(it) < line.qty) {
        throw fluticsErr('Algum SKU não existe no Estoque ou não há saldo suficiente.', 'STOCK_REJECTED');
      }
    }

    const at = new Date().toISOString();
    for (const line of lines) {
      const it = itemBySku(line.sku)!;
      const num = `MV-OP-${String(db.seqMv++).padStart(6, '0')}`;
      if (line.kind === 'consume') {
        it.on_hand -= line.qty;
        db.movements.push({
          number: num,
          kind: 'assembly_consume',
          item_id: it.item_id,
          sku: it.sku,
          name: it.name,
          qty: line.qty,
          unit_cost_minor: it.std_cost_minor,
          reason,
          created_at: at,
        });
      } else {
        it.on_hand += line.qty;
        db.movements.push({
          number: num,
          kind: 'assembly_output',
          item_id: it.item_id,
          sku: it.sku,
          name: it.name,
          qty: line.qty,
          unit_cost_minor: it.std_cost_minor,
          reason,
          created_at: at,
        });
      }
    }
    bump();
    return table([]);
  } finally {
    resolve();
    if (postChains.get(ref) === gate) postChains.delete(ref);
  }
}

const mockApi = {
  restock(sku: string, qty: number) {
    const it = itemBySku(sku);
    if (!it) throw new Error(`unknown sku ${sku}`);
    it.on_hand += qty;
    bump();
  },
  onHand(sku: string) {
    return itemBySku(sku)?.on_hand ?? 0;
  },
  get calls() { return [...actionCalls]; },
  movementCount(ref: string) {
    return db.movements.filter((m) => m.reason === `OP ${ref}`).length;
  },
  latestOrder() {
    return db.workOrders[db.workOrders.length - 1] ?? null;
  },
};

(window as unknown as { __mock: typeof mockApi }).__mock = mockApi;
(window as unknown as { __actions: typeof actionCalls }).__actions = actionCalls;

function runQuery<T = unknown>(id: string, args?: Record<string, unknown>): T[] {
  let rows: T[] = [];
  if (id === 'stages_list') rows = stages as T[];
  else if (id === 'custom_fields_list') rows = [] as T[];
  else if (id === 'my_layout') rows = [{ id: 'layout-1', widgets: {}, density: 'comfortable' }] as T[];
  else if (id === 'work_orders_list') {
    const focus = args?.focus_id as string | undefined;
    rows = [...db.workOrders]
      .sort((a, b) => (a.id === focus ? -1 : b.id === focus ? 1 : 0))
      .map((w) => ({ ...w, overdue: false })) as T[];
  } else if (id === 'boms_list') rows = db.boms as T[];
  else if (id === 'item_stock') rows = itemStockRows(args?.q as string | undefined) as T[];
  else if (id === 'bom_stock') rows = bomStockRows(args) as T[];
  else if (id === 'stations_status') rows = db.stations as T[];
  else if (id === 'downtime_by_cause') rows = db.downtime as T[];
  else if (id === 'stage_summary') {
    const map = new Map<string, { stage: string; n: number; amount_minor: number; overdue: number }>();
    for (const w of db.workOrders) {
      const cur = map.get(w.stage) ?? { stage: w.stage, n: 0, amount_minor: 0, overdue: 0 };
      cur.n++; cur.amount_minor += w.amount_minor;
      map.set(w.stage, cur);
    }
    rows = [...map.values()] as T[];
  } else if (id === 'work_orders_events_list' && args?.work_order_id) {
    rows = db.woEvents.filter((e) => e.work_order_id === args.work_order_id) as T[];
  } else if (id === 'work_order_stock_movements' && args?.work_order_id) {
    rows = woMovements(String(args.work_order_id)) as T[];
  } else if (id === 'work_order_materials' && args?.work_order_id) {
    const woid = String(args.work_order_id);
    const byItem = new Map<string, { item_id: string; consumed_qty: number; unit_cost_minor: number; cost_minor: number }>();
    for (const m of db.movements.filter((x) => x.reason === `OP ${woid}` && x.kind === 'assembly_consume')) {
      const cur = byItem.get(m.item_id) ?? { item_id: m.item_id, consumed_qty: 0, unit_cost_minor: m.unit_cost_minor, cost_minor: 0 };
      cur.consumed_qty += m.qty;
      cur.cost_minor += Math.round(m.qty * m.unit_cost_minor);
      byItem.set(m.item_id, cur);
    }
    rows = [...byItem.values()].map((r) => ({
      ...r,
      unit_cost_minor: r.consumed_qty ? Math.round(r.cost_minor / r.consumed_qty) : 0,
    })) as T[];
  } else if (id === 'work_order_cost' && args?.work_order_id) {
    const w = db.workOrders.find((x) => x.id === args.work_order_id);
    if (w) {
      const matLive = woMaterialsCost(w.id);
      const frozen = w.stage === 'concluida';
      const materials = frozen ? (w.materials_cost_minor ?? 0) : matLive;
      const labor = frozen ? (w.labor_cost_minor ?? 0) : 0;
      const machine = frozen ? (w.machine_cost_minor ?? 0) : 0;
      const overhead = frozen ? (w.overhead_cost_minor ?? 0) : 0;
      const total = materials + labor + machine + overhead;
      rows = [{
        id: w.id,
        stage: w.stage,
        produced_qty: w.produced_qty,
        frozen,
        materials_minor: materials,
        labor_minor: labor,
        machine_minor: machine,
        overhead_minor: overhead,
        total_minor: frozen ? (w.cost_total_minor ?? total) : total,
        unit_cost_minor: frozen ? w.unit_cost_minor : (w.produced_qty > 0 ? Math.round(total / w.produced_qty) : null),
      }] as T[];
    }
  }
  return rows;
}

export function useQuery<T = unknown>(id: string, args?: Record<string, unknown>, opts?: { enabled?: boolean }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const l = () => tick((x) => x + 1);
    listeners.add(l);
    return () => listeners.delete(l);
  }, []);
  if (opts?.enabled === false) {
    return { data: table([] as T[]), rows: [] as T[], loading: false, error: null, refetch: async () => table([] as T[]) };
  }
  const rows = runQuery<T>(id, args);
  return { data: table(rows), rows, loading: false, error: null, refetch: async () => table(runQuery<T>(id, args)) };
}

export function useAction() {
  return { run: async () => table([]), loading: false, error: null };
}

export function toast(msg: string, kind = 'info') {
  const fn = kind === 'error' ? message.error : kind === 'success' ? message.success : message.info;
  fn(msg);
}

export async function action(id: string, args: Record<string, unknown> = {}) {
  if (id === 'inventory.post_work_order_stock_v1') {
    const ref = String(args.ref ?? '');
    const lines = (args.lines ?? []) as { sku: string; qty: number; kind: 'consume' | 'output' }[];
    const result = await postWorkOrderStock(ref, lines);
    actionCalls.push({ id, args });
    return result;
  }

  actionCalls.push({ id, args });

  if (id === 'save_bom') {
    const bid = String(args.id);
    const row: BomRow = {
      id: bid,
      product: String(args.product),
      sku: args.sku ? String(args.sku) : null,
      output_qty: Number(args.output_qty),
      components: args.components as BomRow['components'],
    };
    const ix = db.boms.findIndex((b) => b.id === bid);
    if (ix >= 0) db.boms[ix] = row;
    else db.boms.push(row);
    bump();
    return table([]);
  }

  if (id === 'delete_bom') {
    db.boms = db.boms.filter((b) => b.id !== args.id);
    bump();
    return table([]);
  }

  if (id === 'create_work_order') {
    const id = crypto.randomUUID();
    const bomId = args.bom_id ? String(args.bom_id) : null;
    const bom = bomId ? db.boms.find((b) => b.id === bomId) : undefined;
    const yy = String(new Date().getFullYear()).slice(-2);
    const number = `OP-${yy}-${String(db.seqOp++).padStart(4, '0')}`;
    const wo: WoRow = {
      id,
      client_ref: String(args.client_ref ?? id),
      number,
      title: String(args.title),
      subtitle: null,
      stage: String(args.stage ?? 'planejada'),
      owner: 'u1',
      owner_name: 'Produção',
      due_date: args.due_date ? String(args.due_date) : null,
      amount_minor: Number(args.amount_minor ?? 0),
      progress: 0,
      flag: 'normal',
      tags: null,
      custom: null,
      product: bom?.product ?? (args.product ? String(args.product) : null),
      station: null,
      qty: Number(args.qty ?? 1),
      produced_qty: 0,
      scrap_qty: 0,
      sales_order_ref: args.sales_order_ref ? String(args.sales_order_ref) : null,
      sales_order_id: null,
      sales_order_line_id: null,
      customer: null,
      planned_start: null,
      planned_end: null,
      actual_start: null,
      actual_end: null,
      released_at: null,
      qc_at: null,
      bom_id: bomId,
      bom: bom ? bomSnapshot(bom) : null,
      stock_synced_at: null,
      materials_cost_minor: null,
      labor_cost_minor: null,
      machine_cost_minor: null,
      overhead_cost_minor: null,
      cost_total_minor: null,
      unit_cost_minor: null,
      overdue: false,
    };
    db.workOrders.push(wo);
    db.woEvents.push({ id: crypto.randomUUID(), work_order_id: id, kind: 'created', text: 'Criado', at: new Date().toISOString(), by_name: 'Produção' });
    bump();
    return table([]);
  }

  if (id === 'move_work_order') {
    const woid = String(args.id);
    const stage = String(args.stage);
    const wo = db.workOrders.find((w) => w.id === woid);
    if (!wo) throw fluticsErr('Ordem não encontrada.');
    if (wo.stage === 'concluida' || wo.stage === 'cancelada') {
      throw fluticsErr('Ordem concluída ou cancelada não muda de etapa; o custo já foi congelado.', 'FINISHED');
    }
    if (stage === 'concluida' && (wo.sales_order_line_id || wo.bom)) {
      throw fluticsErr('Ordens com lista de materiais ou pedido são concluídas com complete_work_order, que congela o custo.', 'USE_COMPLETE');
    }
    wo.stage = stage;
    db.woEvents.push({ id: crypto.randomUUID(), work_order_id: woid, kind: 'moved', text: stage, at: new Date().toISOString(), by_name: 'Produção' });
    bump();
    return table([]);
  }

  if (id === 'update_work_order') {
    const wo = db.workOrders.find((w) => w.id === args.id);
    if (!wo) throw fluticsErr('Ordem não encontrada.');
    if (args.bom_id !== undefined) {
      const bomId = args.bom_id ? String(args.bom_id) : null;
      wo.bom_id = bomId;
      const bom = bomId ? db.boms.find((b) => b.id === bomId) : undefined;
      wo.bom = bom ? bomSnapshot(bom) : null;
      if (bom && !wo.product) wo.product = bom.product;
    }
    bump();
    return table([]);
  }

  if (id === 'report_output') {
    const wo = db.workOrders.find((w) => w.id === args.id);
    if (!wo) throw fluticsErr('Ordem não encontrada.');
    wo.produced_qty = Number(args.produced_qty ?? 0);
    if (args.progress != null) wo.progress = Number(args.progress);
    bump();
    return table([]);
  }

  if (id === 'send_to_qc') {
    const wo = db.workOrders.find((w) => w.id === args.id);
    if (!wo || wo.stage !== 'producao' || !(wo.produced_qty > 0)) {
      throw fluticsErr('A ordem precisa estar em produção e ter quantidade produzida apurada.', 'BAD_STATE');
    }
    wo.stage = 'inspecao';
    wo.qc_at = new Date().toISOString();
    db.woEvents.push({ id: crypto.randomUUID(), work_order_id: wo.id, kind: 'moved', text: 'inspecao', at: wo.qc_at, by_name: 'Produção' });
    bump();
    return table([]);
  }

  if (id === 'complete_work_order') {
    const woid = String(args.id);
    const wo = db.workOrders.find((w) => w.id === woid);
    if (!wo || wo.stage !== 'inspecao' || !(wo.produced_qty > 0)) {
      throw fluticsErr('Só uma ordem em inspeção, com produção apurada, pode ser concluída.', 'BAD_STATE');
    }
    const bom = wo.bom as BomRow | null;
    let needsPost = false;
    if (bom && wo.produced_qty > 0) {
      needsPost = !!bom.sku?.trim() || (bom.components ?? []).some((c) => !!c.sku?.trim());
    }
    const posted = db.movements.some((m) => m.reason === `OP ${woid}`);
    if (needsPost && !posted) {
      throw fluticsErr('O estoque da ordem ainda não foi registrado no Estoque. Conclua a ordem no app Produção ou registre antes com inventory.post_work_order_stock_v1.', 'STOCK_FAILED');
    }
    if (needsPost || posted) wo.stock_synced_at = wo.stock_synced_at ?? new Date().toISOString();
    const expected = woMaterialsCost(woid);
    const passed = Number(args.materials_cost_minor ?? 0);
    if (passed !== expected) {
      throw fluticsErr('O consumo de material mudou no Estoque; recarregue a ordem e confirme de novo.', 'COST_CHANGED');
    }
    wo.stage = 'concluida';
    wo.progress = 100;
    wo.actual_end = new Date().toISOString().slice(0, 10);
    wo.materials_cost_minor = expected;
    wo.labor_cost_minor = 0;
    wo.machine_cost_minor = 0;
    wo.overhead_cost_minor = 0;
    wo.cost_total_minor = expected;
    wo.unit_cost_minor = wo.produced_qty > 0 ? Math.round(expected / wo.produced_qty) : null;
    db.woEvents.push({ id: crypto.randomUUID(), work_order_id: woid, kind: 'moved', text: 'concluida', at: new Date().toISOString(), by_name: 'Produção' });
    bump();
    return table([]);
  }

  if (id === 'mark_stock_synced') {
    const wo = db.workOrders.find((w) => w.id === args.id);
    if (!wo || wo.stage !== 'concluida' || wo.stock_synced_at) {
      throw fluticsErr('Só ordens concluídas sem sincronização de estoque podem ser marcadas.', 'BAD_STATE');
    }
    wo.stock_synced_at = new Date().toISOString();
    bump();
    return table([]);
  }

  return table([]);
}

export async function query<T = unknown>(id: string, args?: Record<string, unknown>) {
  return table(runQuery<T>(id, args));
}

export function getUser() {
  return { id: 'u1', name: 'Produção', email: 'producao@example.com' };
}
export function useUser() {
  return getUser();
}
export function useTheme(): 'light' | 'dark' {
  return (document.documentElement.getAttribute('data-theme') as 'light' | 'dark') ?? 'light';
}
export const config = { app: 'production', app_id: '1', name: 'Produção', version: '0.4.14', toolchain: '2026.10' };

export function Link({ to, children, style, onClick, className }: { to?: string; children: ReactNode; style?: CSSProperties; onClick?: (e: MouseEvent) => void; className?: string }) {
  return (
    <a
      href={`#${to ?? '/'}`}
      className={className}
      style={style}
      onClick={(e) => {
        onClick?.(e);
        if (!e.defaultPrevented) {
          e.preventDefault();
          navigateApp(to ?? '/');
        }
      }}
    >
      {children}
    </a>
  );
}

export const files = { save: async () => {}, open: async () => {} };
export const saveFile = files.save;
export const openFile = files.open;
export function ready() { return Promise.resolve(); }
export const getShellOrigin = () => '';
export const shellHref = (path = '/') => `#${path}`;
export async function recordHref(_app: string, _type: string, id: string | number) {
  return `#/${id}`;
}
export function DownloadPdf({ children, ...rest }: { document: string; record?: string; children?: ReactNode }) {
  return (
    <button type="button" {...rest}>
      {children}
    </button>
  );
}

// Test/harness locale helpers: keep existing Portuguese assertions under the new i18n layer.
export type Locale = 'en' | 'pt-BR';
export const getLocale = (): Locale => 'pt-BR';
export const useLocale = (): Locale => 'pt-BR';
export const formatDate = (value: string | number | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  value == null || value === '' ? '—' : new Date(value).toLocaleDateString('pt-BR', typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? { ...opts, timeZone: 'UTC' } : opts);
export const formatNumber = (value: number, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', opts).format(value);
export const formatCurrency = (value: number, currency: string, opts?: Intl.NumberFormatOptions) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, ...(opts || {}) }).format(value);
