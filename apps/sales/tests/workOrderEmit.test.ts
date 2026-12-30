import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('sales.work_order_requested.v1', () => {
  it('declares optional bom in emit schema', () => {
    const blocks = [...yaml.matchAll(/type: sales\.work_order_requested\.v1[\s\S]*?sql: \|/g)];
    expect(blocks.length).toBeGreaterThanOrEqual(2);
    for (const m of blocks) {
      expect(m[0]).toMatch(/name: bom, type: json, optional: true/);
    }
  });
});