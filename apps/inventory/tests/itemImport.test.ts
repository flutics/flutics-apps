import { describe, expect, it } from 'vitest';
import { parseCsv } from '../src/flutics-ui';
import { autoMap, buildRows, chunk, mergeImportResults, parseActionResult, parseMoneyToMinor } from '../src/utils/itemImport';

const DOLIBARR_FIXTURE = `﻿Ref.;Label;Preço Unit. (liq.)
"SKU-1";"Produto ""A""";"1.234,56"
REF-2;Item B;10,5`;

describe('parseCsv + autoMap', () => {
  it('handles semicolon, BOM and quoted fields', () => {
    const rows = parseCsv(DOLIBARR_FIXTURE);
    expect(rows).toHaveLength(2);
    expect(rows[0]['ref.']).toBe('SKU-1');
    expect(rows[0].label).toContain('Produto "A"');
    const map = autoMap(Object.keys(rows[0]));
    expect(map[Object.keys(rows[0]).find((k) => k.includes('ref'))!]).toBe('sku');
    expect(map[Object.keys(rows[0]).find((k) => k.includes('label'))!]).toBe('name');
    const priceKey = Object.keys(rows[0]).find((k) => k.includes('preço') || k.includes('preco'))!;
    expect(map[priceKey]).toBe('cost');
  });

  it('maps Dolibarr headers', () => {
    const headers = parseCsv(DOLIBARR_FIXTURE)[0];
    const keys = Object.keys(headers);
    const m = autoMap(keys);
    expect(Object.values(m)).toContain('sku');
    expect(Object.values(m)).toContain('name');
    expect(Object.values(m)).toContain('cost');
  });

  it('maps PT and EN headers', () => {
    const pt = autoMap(['sku', 'nome', 'unidade', 'categoria', 'preço']);
    expect(pt.sku).toBe('sku');
    expect(pt.nome).toBe('name');
    expect(pt.unidade).toBe('uom');
    expect(pt.categoria).toBe('category');
    expect(pt['preço']).toBe('cost');
    const en = autoMap(['code', 'name', 'uom', 'category', 'unit price']);
    expect(en.code).toBe('sku');
    expect(en.name).toBe('name');
    expect(en.uom).toBe('uom');
    expect(en['unit price']).toBe('cost');
  });
});

describe('parseMoneyToMinor', () => {
  it('parses pt-BR and US formats', () => {
    expect(parseMoneyToMinor('1.234,56')).toBe(123456);
    expect(parseMoneyToMinor('1234.56')).toBe(123456);
    expect(parseMoneyToMinor('10,5')).toBe(1050);
    expect(parseMoneyToMinor('')).toBe(null);
    expect(parseMoneyToMinor('abc')).toBe('invalid');
  });
});

describe('buildRows', () => {
  const rows = parseCsv(DOLIBARR_FIXTURE);
  const headers = Object.keys(rows[0]);
  const refKey = headers.find((h) => h.startsWith('ref'))!;
  const labelKey = headers.find((h) => h.includes('label'))!;
  const priceKey = headers.find((h) => h.includes('preço') || h.includes('preco'))!;

  it('builds payload and validates rows', () => {
    const mapping = { [refKey]: 'sku', [labelKey]: 'name', [priceKey]: 'cost' } as Record<string, 'sku' | 'name' | 'cost'>;
    const { rows: built, errors } = buildRows(rows, mapping);
    expect(errors).toHaveLength(0);
    expect(built[0].std_cost_minor).toBe('123456');
    expect(built[0].sku).toBe('SKU-1');
    const bad = buildRows([{ x: '' }], { x: 'sku' });
    expect(bad.errors.length).toBeGreaterThan(0);
  });
});

describe('chunk', () => {
  it('splits at 500', () => {
    const arr = Array.from({ length: 501 }, (_, i) => i);
    const parts = chunk(arr, 500);
    expect(parts).toHaveLength(2);
    expect(parts[0]).toHaveLength(500);
    expect(parts[1]).toHaveLength(1);
  });
});

describe('parseActionResult + mergeImportResults', () => {
  it('maps item_import_result rows', () => {
    const a = parseActionResult({ imported: 2, updated: 1, skipped: 0, errors: [{ row: 3, message: 'x' }] });
    expect(a.imported).toBe(2);
    expect(a.errors[0].row).toBe(3);
    const merged = mergeImportResults([a, parseActionResult({ imported: 0, updated: 0, skipped: 1, errors: [] })]);
    expect(merged.imported).toBe(2);
    expect(merged.skipped).toBe(1);
  });
});