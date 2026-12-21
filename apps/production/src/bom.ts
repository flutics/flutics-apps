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