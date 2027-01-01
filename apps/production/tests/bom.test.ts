import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('production BOM manifest', () => {
  it('declares boms table with validation trigger', () => {
    const start = yaml.indexOf('\n  boms:');
    expect(start).toBeGreaterThanOrEqual(0);
    const block = yaml.slice(start, yaml.indexOf('\nlinks:', start));
    expect(block).toContain('product: { type: text, required: true, max_length: 240 }');
    expect(block).toContain('output_qty: { type: "numeric(12,3)", required: true, min: 0.001 }');
    expect(block).toContain('components: { type: json, required: true }');
    expect(block).toContain('trg_bom_validate');
    expect(block).toContain("jsonb_typeof(v_elem->'name')");
    expect(block).toContain('v_qty >= 1000000000000');
    expect(block).toContain('jsonb_array_length');
  });

  it('snapshots BOM on work orders when bom_id changes', () => {
    expect(yaml).toContain('trg_work_order_bom');
    expect(yaml).toContain("raise exception 'Lista de materiais não encontrada.'");
    expect(yaml).toContain('old.bom_id is not distinct from new.bom_id');
    expect(yaml).toContain('new.bom := old.bom');
    expect(yaml).toContain('old.bom_id is not null');
    expect(yaml).toContain('bom_id: { type: uuid }');
    expect(yaml).toContain('new.product is not distinct from old.bom->>\'product\'');
    expect(yaml).toContain('bom: { type: json }');
  });

  it('exposes list query and manager actions', () => {
    expect(yaml).toContain('- id: boms_list');
    expect(yaml).toMatch(/production_ensure_wo_stock\(p_id uuid, p_posted boolean\)/);
    expect(yaml).toMatch(/drop function if exists \{schema\}\.production_ensure_wo_stock\(uuid\)/);
    expect(yaml).toMatch(/from work_orders/);
    expect(yaml).toMatch(/bom is not null/);
    expect(yaml).toContain('- id: save_bom');
    expect(yaml).toContain('kind: merge_data');
    expect(yaml).toContain('upsert: true');
    expect(yaml).toContain('- id: delete_bom');
    expect(yaml).toContain('agent: { enabled: true, confirm: true }');
  });

  it('includes bom columns on work_orders_list', () => {
    const start = yaml.indexOf('- id: work_orders_list');
    const block = yaml.slice(start, yaml.indexOf('- id: work_order_detail', start));
    expect(block).toContain('t.bom_id, t.bom');
  });

  it('wires bom_id on create and update work orders', () => {
    const create = yaml.slice(yaml.indexOf('- id: create_work_order'), yaml.indexOf('- id: move_work_order'));
    const update = yaml.slice(yaml.indexOf('- id: update_work_order'), yaml.indexOf('- id: save_stage'));
    expect(create).toContain('bom_id: { optional: true');
    expect(update).toContain('bom_id: { optional: true');
  });

  it('matches assembly consume movements by sales line or OP reason', () => {
    const reason = "m.reason = 'OP ' || w.id::text";
    const materials = yaml.slice(yaml.indexOf('- id: work_order_materials'), yaml.indexOf('- id: work_order_cost'));
    const cost = yaml.slice(yaml.indexOf('- id: work_order_cost'), yaml.indexOf('- id: item_stock'));
    const complete = yaml.slice(yaml.indexOf('- id: complete_work_order'), yaml.indexOf('- id: backfill_materials_cost'));
    const move = yaml.slice(yaml.indexOf('- id: move_work_order'), yaml.indexOf('- id: update_work_order'));
    expect(yaml).toContain('inventory.item_availability_v1');
    expect(yaml).toContain('inventory.reservations_v1');
    expect(yaml).toContain('reservations_v1 r');
    expect(materials).toContain(reason);
    expect(cost).toContain(reason);
    expect((complete.match(new RegExp(reason.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) ?? []).length).toBe(2);
    expect(move).toContain('bom is not null');
    expect(yaml).toContain('- id: item_stock');
    expect(yaml).toContain('- id: bom_stock');
    expect(yaml).toContain('- id: work_order_stock_movements');
    expect(yaml).not.toContain('Linhas sem ordem de venda não têm materiais');
  });
});