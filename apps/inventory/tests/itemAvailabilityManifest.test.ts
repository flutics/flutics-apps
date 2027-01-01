import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'flutics.yaml'), 'utf8');

function exportBlock(name: string): string {
  const start = yaml.indexOf(`\n  - name: ${name}\n`);
  expect(start).toBeGreaterThanOrEqual(0);
  const next = yaml.indexOf('\n  - name: ', start + 1);
  return next === -1 ? yaml.slice(start) : yaml.slice(start, next);
}

describe('inventory item availability and work-order stock manifest', () => {
  it('exports item_availability_v1 to production (unreserved aggregate; bom_stock adjusts per line)', () => {
    const block = exportBlock('item_availability_v1');
    expect(block).toContain('visibility: protected');
    expect(block).toContain('share_with: [app:production]');
    expect(block).toContain("b.lot_key = ''");
    expect(block).toContain('coalesce(sum(greatest(0, b.on_hand - b.reserved)), 0) as available');
    expect(block).toContain('coalesce(sum(b.on_hand), 0) as on_hand');
    expect(block).toMatch(/item_id: uuid/);
    expect(block).toMatch(/std_cost_minor: bigint/);
  });

  it('inventory_post_work_order counts same-line reservations as available', () => {
    const fnStart = yaml.indexOf('create or replace function {schema}.inventory_post_work_order');
    expect(fnStart).toBeGreaterThanOrEqual(0);
    const fnBody = yaml.slice(fnStart, fnStart + 7000);
    expect(fnBody).toContain('p_sales_order_line_id');
    expect(fnBody).toContain("r.status = 'active'");
    expect(fnBody).toContain('inventory_split_reservations(v_ids');
  });

  it('serializes concurrent inventory_post_work_order by OP ref before idempotency check', () => {
    const fnStart = yaml.indexOf('create or replace function {schema}.inventory_post_work_order');
    expect(fnStart).toBeGreaterThanOrEqual(0);
    const fnBody = yaml.slice(fnStart, fnStart + 4500);
    expect(fnBody).toContain("perform pg_advisory_xact_lock(hashtextextended('wo-stock:' || p_ref, 0));");
    const lockAt = fnBody.indexOf('pg_advisory_xact_lock');
    const idemAt = fnBody.indexOf('stock_movements where reason = v_reason');
    expect(lockAt).toBeGreaterThan(0);
    expect(idemAt).toBeGreaterThan(lockAt);
  });

  it('posts assembly movements idempotently by reason and stable client_ref', () => {
    const fnStart = yaml.indexOf('create or replace function {schema}.inventory_post_work_order');
    const fnBody = yaml.slice(fnStart, fnStart + 8000);
    expect(fnBody).toContain("'assembly_consume'");
    expect(fnBody).toContain("'assembly_output'");
    expect(fnBody).toContain('client_ref');
    expect(fnBody).toContain('stock_movements where reason = v_reason and deleted_at is null');
  });
});