import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// App -> table that must be empty for the first-install seed to run.
const APPS: Record<string, string> = {
  legal: 'contracts', marketing: 'campaigns', people: 'candidates', production: 'work_orders', shipping: 'shipments',
  sales: 'accounts', billing: 'clients', inventory: 'items',
};

describe('first-install demo seed', () => {
  for (const [app, table] of Object.entries(APPS)) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(`${app} seeds once when ${table} is empty and exposes can_seed`, () => {
      expect(yaml).toContain(`function {schema}.${app}_seed_if_empty()`);
      expect(yaml).toContain(`if exists (select 1 from {schema}.${table}) then return false; end if;`);
      expect(yaml).toContain(`- "select {schema}.${app}_seed_if_empty()"`);
      expect(yaml).toMatch(/- id: can_seed\n(?:.*\n)*?\s+sql: select has_group\('ops-admin'\) as admin/);
    });
  }
});
