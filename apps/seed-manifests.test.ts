import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const NO_AUTO_SEED = ['sales', 'billing', 'inventory', 'inbox', 'shipping', 'production', 'roadmap'] as const;

const DEMO_FALSE = ['sales', 'billing', 'inventory', 'inbox', 'shipping', 'production', 'command-center'] as const;

describe('fresh install: no automatic demo seed hooks', () => {
  for (const app of NO_AUTO_SEED) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(`${app} does not call *_seed_if_empty() from table hooks`, () => {
      expect(yaml).not.toMatch(/- "select \{schema\}\.\w+_seed_if_empty\(\)"/);
      expect(yaml).not.toMatch(/- "select \{schema\}\.sales_seed_fixed_costs\(\)"/);
    });
    it(`${app} still exposes manual sample seed/clear where applicable`, () => {
      if (app === 'roadmap') {
        expect(yaml).toContain('roadmap_seed_demo');
        return;
      }
      if (app === 'shipping' || app === 'production') {
        expect(yaml).toContain('- id: seed_demo');
        return;
      }
      expect(yaml).toMatch(/seed_(sample|demo)|seed_sample_data/);
    });
  }
});

describe('demo_mode defaults off for operational apps', () => {
  for (const app of DEMO_FALSE) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(`${app} settings.demo_mode default is false`, () => {
      expect(yaml).toContain('demo_mode: { type: boolean, default: false }');
      expect(yaml).not.toContain('demo_mode: { type: boolean, default: true }');
    });
  }
});

describe('ops can still opt in to demo data', () => {
  for (const app of ['sales', 'billing', 'inventory', 'inbox'] as const) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(`${app} exposes can_seed for ops-admin`, () => {
      expect(yaml).toMatch(/- id: can_seed\n    description: [^\n]*\n    sql: select has_group\('ops-admin'\) as admin\n/);
    });
  }
});