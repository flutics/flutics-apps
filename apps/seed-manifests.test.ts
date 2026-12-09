import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// App -> table that must be empty for the first-install seed to run.
const APPS: Record<string, string> = {
  legal: 'contracts', marketing: 'campaigns', people: 'candidates', production: 'work_orders', shipping: 'shipments',
  sales: 'accounts', billing: 'clients', inventory: 'items', inbox: 'channels',
};

describe('first-install demo seed', () => {
  for (const [app, table] of Object.entries(APPS)) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(`${app} seeds once when ${table} is empty and exposes can_seed`, () => {
      expect(yaml).toContain(`function {schema}.${app}_seed_if_empty()`);
      // A non-empty main table hands over to the legacy reseed (which only replaces untouched demo data); legal has none.
      const nonEmpty = app === 'legal' ? 'return false' : `return {schema}.${app}_reseed_legacy()`;
      expect(yaml).toContain(`if exists (select 1 from {schema}.${table}) then ${nonEmpty}; end if;`);
      expect(yaml).toContain(`- "select {schema}.${app}_seed_if_empty()"`);
      expect(yaml).toMatch(/- id: can_seed\n    description: [^\n]*\n    sql: select has_group\('ops-admin'\) as admin\n/);
      // The hook must sit on the last table so every table and index exists when it runs.
      const tables = yaml.slice(yaml.indexOf('\ntables:\n'), yaml.indexOf('\nqueries:\n'));
      const names = [...tables.matchAll(/^ {2}(\w+):$/gm)].map((m) => m[1]);
      const last = tables.slice(tables.lastIndexOf(`\n  ${names[names.length - 1]}:`));
      expect(last).toContain(`${app}_seed_if_empty()`);
      expect(names).toContain(table);
    });
    it(`${app} seed_if_empty honours the demo_mode opt-out`, () => {
      expect(yaml).toContain('demo_mode: { type: boolean, default: true }');
      expect(yaml).toContain('where demo_mode is false and deleted_at is null) then return false');
    });
  }
});

describe('roadmap first-install seed', () => {
  const yaml = readFileSync(new URL('./roadmap/flutics.yaml', import.meta.url), 'utf8');
  it('seeds once when no board has ever existed, from the last table', () => {
    expect(yaml).toContain('if exists (select 1 from {schema}.boards) then return false; end if;');
    const settings = yaml.slice(yaml.indexOf('\n  settings:\n'), yaml.indexOf('\nqueries:\n'));
    expect(settings).toContain('- "select {schema}.roadmap_seed_if_empty()"');
  });
});
