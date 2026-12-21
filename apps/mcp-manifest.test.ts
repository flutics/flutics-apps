import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const APPS = [
  'sales',
  'billing',
  'inventory',
  'inbox',
  'shipping',
  'production',
  'roadmap',
  'command-center',
  'import',
] as const;

const DELETE_ACTIONS: Record<string, string[]> = {
  sales: ['delete_account', 'delete_contact', 'delete_lead', 'delete_quote', 'delete_product', 'delete_order', 'delete_opportunity'],
  billing: ['delete_client', 'delete_invoice'],
  inventory: ['delete_item', 'delete_supplier', 'delete_location', 'delete_purchase_draft'],
  inbox: ['delete_conversation', 'delete_channel'],
  import: ['delete_import_run'],
  'command-center': [],
  shipping: [],
  production: ['delete_bom'],
  roadmap: [],
};

describe('MCP wipe and delete actions', () => {
  for (const app of APPS) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(`${app} has clear_all_data with ops-admin and agent confirm`, () => {
      expect(yaml).toContain('- id: clear_all_data');
      const block = yaml.slice(yaml.indexOf('- id: clear_all_data'), yaml.indexOf('- id: clear_all_data') + 600);
      expect(block).toContain('require: ops-admin');
      expect(block).toContain('confirm: true');
      expect(block).toContain('confirm: { type: text, required: true');
      expect(block).toContain('DELETE ALL');
    });
    for (const actionId of DELETE_ACTIONS[app]) {
      it(`${app} exposes agent delete action ${actionId}`, () => {
        const re = new RegExp(`- id: ${actionId}\\n`);
        expect(yaml).toMatch(re);
        const start = yaml.search(re);
        const block = yaml.slice(start, start + 500);
        expect(block).toMatch(/agent: (true|\{ enabled: true, confirm: true \})/);
      });
    }
  }
});

describe('inventory save_item for sku+name only', () => {
  const yaml = readFileSync(new URL('./inventory/flutics.yaml', import.meta.url), 'utf8');
  it('items.kind has default finished_good and save_item documents optional kind', () => {
    expect(yaml).toMatch(/kind:.*default: finished_good/);
    const save = yaml.slice(yaml.indexOf('- id: save_item'), yaml.indexOf('- id: save_items'));
    expect(save).toContain('- id: save_item');
    expect(save).toContain('sku:');
    expect(save).toContain('name:');
    expect(save).toContain('finished_good');
    expect(save).toContain('std_cost_minor');
  });
  it('save_items bulk action exists', () => {
    expect(yaml).toContain('- id: save_items');
  });
});

describe('no auto seed hooks in MCP scope', () => {
  for (const app of ['sales', 'billing', 'inventory', 'inbox', 'shipping', 'production', 'roadmap'] as const) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(app, () => {
      expect(yaml).not.toMatch(/- "select \{schema\}\.\w+_seed_if_empty\(\)"/);
    });
  }
});