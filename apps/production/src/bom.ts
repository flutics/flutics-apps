const qtyFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });

export interface BomComponent {
  name: string;
  qty: number | string;
  sku?: string;
  uom?: string;
}

export interface BomSnapshot {
  product: string;
  sku?: string | null;
  output_qty: number | string;
  components: BomComponent[];
}

export interface BomRow {
  id: string;
  product: string;
  sku: string | null;
  output_qty: number | string;
  components: BomComponent[];
}

export interface RequiredMaterialRow {
  sku: string;
  name: string;
  uom: string;
  qty: number;
}

const n = (v: unknown) => Number(v ?? 0);

/** Parses pt-BR component qty strings (1,5 · 1.5 · 1.000,5). */
export function parseComponentQty(raw: string): number {
  const t = raw.trim();
  if (!t) return NaN;
  if (t.includes(',') && t.includes('.')) {
    return t.lastIndexOf(',') > t.lastIndexOf('.')
      ? Number(t.replace(/\./g, '').replace(',', '.'))
      : Number(t.replace(/,/g, ''));
  }
  if (t.includes(',')) return Number(t.replace(',', '.'));
  if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  return Number(t);
}

/** Scales BOM component qty per batch to the planned order quantity (3 decimal places). */
export function requiredMaterials(bom: BomSnapshot | null | undefined, orderQty: number): RequiredMaterialRow[] {
  if (!bom?.components?.length) return [];
  const output = n(bom.output_qty);
  if (!(output > 0) || !(orderQty > 0)) return [];
  const scale = orderQty / output;
  return bom.components.map((c) => ({
    sku: c.sku?.trim() || '—',
    name: c.name,
    uom: c.uom?.trim() || '—',
    qty: Math.round(n(c.qty) * scale * 1000) / 1000,
  }));
}

export const formatQty = (qty: number) => qtyFmt.format(qty);

export type StockLine = { sku: string; qty: number; kind: 'consume' | 'output' };

/** Inventory movements for a completed manual work order from its BOM snapshot and produced qty. */
export function stockLines(row: { bom: BomSnapshot | null; produced_qty: number }): { lines: StockLine[]; skipped: number } {
  const bom = row.bom;
  const produced = n(row.produced_qty);
  if (!bom || !(produced > 0)) return { lines: [], skipped: 0 };
  const materials = requiredMaterials(bom, produced);
  const lines: StockLine[] = [];
  let skipped = 0;
  // A BOM may repeat a SKU; Inventory needs one line per item.
  const bySku = new Map<string, StockLine>();
  for (const m of materials) {
    if (m.sku === '—') { skipped++; continue; }
    const key = m.sku.toLowerCase();
    const line = bySku.get(key);
    if (line) line.qty = Math.round((line.qty + m.qty) * 1000) / 1000;
    else { const l: StockLine = { sku: m.sku, qty: m.qty, kind: 'consume' }; bySku.set(key, l); lines.push(l); }
  }
  const outSku = bom.sku?.trim();
  if (outSku) lines.push({ sku: outSku, qty: produced, kind: 'output' });
  return { lines, skipped };
}