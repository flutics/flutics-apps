import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'flutics.yaml'), 'utf8');

describe('inventory lots manifest', () => {
  it('exposes save_lot and lots_list', () => {
    expect(yaml).toContain('- id: save_lot');
    expect(yaml).toContain('- id: lots_list');
    expect(yaml).toContain('key: [item_id, lot_code]');
    expect(yaml).toContain('expires_on: { type: date }');
  });

  it('rejects mismatched lot_id on stock movements', () => {
    expect(yaml).toContain("raise exception 'unknown lot'");
    expect(yaml).toContain("raise exception 'lot does not belong to item'");
  });
});