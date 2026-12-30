import { t } from '../i18n';
import { localizedList, parseMoneyInput } from '../flutics-ui';
import { ITEM_KIND } from './labels';

export type ItemImportField = 'sku' | 'name' | 'kind' | 'uom' | 'category' | 'min_qty' | 'reorder_qty' | 'cost';

export const ITEM_IMPORT_FIELDS: { key: ItemImportField; label: string; required: boolean }[] = localizedList([
  { key: 'sku', label: 'SKU', required: true },
  { key: 'name', label: 'Name', required: true },
  { key: 'kind', label: 'Type', required: false },
  { key: 'uom', label: 'Unit', required: false },
  { key: 'category', label: 'Category', required: false },
  { key: 'min_qty', label: 'Reorder level', required: false },
  { key: 'reorder_qty', label: 'Repurchase quantity', required: false },
  { key: 'cost', label: 'Unit cost', required: false },
]);

const KIND_KEYS = new Set(Object.keys(ITEM_KIND));

function normHeader(h: string): string {
  return h
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Column header aliases (PT / EN / Dolibarr) → canonical import field. */
export const FIELD_ALIASES: Record<ItemImportField, string[]> = {
  sku: ['ref.', 'ref', 'referencia', 'referência', 'sku', 'code', 'codigo', 'código'],
  name: ['label', 'rotulo', 'rótulo', 'libelle', 'libellé', 'nome', 'name', 'descricao', 'descrição'],
  kind: ['kind', 'tipo', 'type'],
  uom: ['unit', 'unidade', 'uom', 'um'],
  category: ['category', 'categoria', 'familia', 'família'],
  min_qty: ['min qty', 'minimo', 'mínimo', 'estoque minimo', 'estoque mínimo', 'minimum stock', 'min_qty'],
  reorder_qty: ['reorder', 'reorder qty', 'recompra', 'reorder_qty'],
  cost: [
    'unit price (excl.)',
    'unit price excl.',
    'preco unit. (liq.)',
    'preço unit. (liq.)',
    'preço unit liq',
    'liquid unit price',
    'unit price',
    'preco unit. total',
    'preço unit. total',
    'price',
    'preco',
    'preço',
    'custo',
    'cost',
    'std cost',
  ],
};

export function autoMap(headers: string[]): Record<string, ItemImportField | null> {
  const normMap = new Map(headers.map((h) => [normHeader(h), h]));
  const used = new Set<ItemImportField>();
  const out: Record<string, ItemImportField | null> = {};
  for (const h of headers) out[h] = null;
  for (const field of ITEM_IMPORT_FIELDS) {
    for (const a of FIELD_ALIASES[field.key]) {
      const hit = normMap.get(normHeader(a));
      if (hit && !used.has(field.key)) {
        out[hit] = field.key;
        used.add(field.key);
        break;
      }
    }
  }
  return out;
}

/** Parses pt-BR / US money strings to integer minor units (centavos). */
export function parseMoneyToMinor(raw: string | undefined): number | null | 'invalid' {
  const t = (raw ?? '').trim();
  if (t === '') return null;
  const parsed = parseMoneyInput(t, 2);
  if (parsed === '' || parsed === '-') return 'invalid';
  const n = Number(parsed);
  if (!Number.isFinite(n) || n < 0) return 'invalid';
  return Math.round(n * 100);
}

export type ItemImportPayloadRow = {
  row: number;
  sku: string;
  name: string;
  kind?: string;
  uom?: string;
  category?: string | null;
  min_qty?: string;
  reorder_qty?: string;
  std_cost_minor?: string;
};

export type RowBuildError = { row: number; message: string };

function cell(row: Record<string, string>, col: string | undefined): string {
  return col ? (row[col] ?? '').trim() : '';
}

function parseQty(raw: string): number | null | 'invalid' {
  if (raw === '') return null;
  const n = Number(raw.replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return 'invalid';
  return n;
}

export function buildRows(
  csvRows: Record<string, string>[],
  mapping: Record<string, ItemImportField | null>,
): { rows: ItemImportPayloadRow[]; errors: RowBuildError[] } {
  const colOf = (field: ItemImportField) => Object.entries(mapping).find(([, v]) => v === field)?.[0];
  const skuCol = colOf('sku');
  const nameCol = colOf('name');
  const rows: ItemImportPayloadRow[] = [];
  const errors: RowBuildError[] = [];

  csvRows.forEach((raw, idx) => {
    const rowNum = idx + 2;
    const issues: string[] = [];
    const sku = cell(raw, skuCol);
    const name = cell(raw, nameCol);
    if (!sku) issues.push(t('SKU required'));
    else if (sku.length > 64) issues.push(t('SKU must have a maximum of 64 characters'));
    if (!name) issues.push(t('Name required'));
    else if (name.length > 200) issues.push(t('Name must have a maximum of 200 characters'));

    let kind: string | undefined;
    const kindRaw = cell(raw, colOf('kind'));
    if (kindRaw) {
      const k = kindRaw.replace(/\s+/g, '_').toLowerCase();
      if (!KIND_KEYS.has(k)) issues.push(t('Invalid item type'));
      else kind = k;
    }

    let uom: string | undefined;
    const uomRaw = cell(raw, colOf('uom'));
    if (uomRaw) {
      if (uomRaw.length > 16) issues.push(t('Unit must have a maximum of 16 characters'));
      else uom = uomRaw;
    }

    const category = cell(raw, colOf('category'));
    if (category.length > 80) issues.push(t('Category must have a maximum of 80 characters'));

    const minRaw = cell(raw, colOf('min_qty'));
    const minQty = parseQty(minRaw);
    if (minQty === 'invalid') issues.push(t('Minimum stock cannot be negative'));

    const reorderRaw = cell(raw, colOf('reorder_qty'));
    const reorderQty = parseQty(reorderRaw);
    if (reorderQty === 'invalid') issues.push(t('Repurchase amount cannot be negative'));

    const costRaw = cell(raw, colOf('cost'));
    const costMinor = parseMoneyToMinor(costRaw);
    if (costMinor === 'invalid') issues.push(t('Invalid cost'));

    if (issues.length) {
      errors.push({ row: rowNum, message: issues.join('. ') });
      return;
    }

    const payload: ItemImportPayloadRow = { row: rowNum, sku, name };
    if (kind) payload.kind = kind;
    if (uom) payload.uom = uom;
    if (category) payload.category = category;
    if (typeof minQty === 'number') payload.min_qty = String(minQty);
    if (typeof reorderQty === 'number') payload.reorder_qty = String(reorderQty);
    if (typeof costMinor === 'number') payload.std_cost_minor = String(costMinor);
    rows.push(payload);
  });

  return { rows, errors };
}

export function chunk<T>(arr: T[], size = 500): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

export type ItemImportActionResult = {
  imported: number;
  updated: number;
  skipped: number;
  errors: { row: number; message: string }[];
};

export function mergeImportResults(parts: ItemImportActionResult[]): ItemImportActionResult {
  const acc: ItemImportActionResult = { imported: 0, updated: 0, skipped: 0, errors: [] };
  for (const p of parts) {
    acc.imported += Number(p.imported ?? 0);
    acc.updated += Number(p.updated ?? 0);
    acc.skipped += Number(p.skipped ?? 0);
    acc.errors.push(...(p.errors ?? []));
  }
  return acc;
}

export function parseActionResult(raw: unknown): ItemImportActionResult {
  if (raw == null) return { imported: 0, updated: 0, skipped: 0, errors: [] };
  const o = typeof raw === 'string' ? (JSON.parse(raw) as ItemImportActionResult) : (raw as ItemImportActionResult);
  return {
    imported: Number(o.imported ?? 0),
    updated: Number(o.updated ?? 0),
    skipped: Number(o.skipped ?? 0),
    errors: Array.isArray(o.errors) ? o.errors.map((e) => ({ row: Number(e.row), message: String(e.message) })) : [],
  };
}