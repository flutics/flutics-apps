import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const NO_AUTO_SEED = ['sales', 'billing', 'inventory', 'inbox', 'shipping', 'production', 'roadmap', 'legal', 'marketing', 'people'] as const;

const DEMO_FALSE = ['sales', 'billing', 'inventory', 'inbox', 'shipping', 'production', 'command-center', 'legal', 'marketing', 'people'] as const;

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
      if (app === 'shipping' || app === 'production' || app === 'legal' || app === 'marketing' || app === 'people') {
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

describe('export views avoid hook-defined SQL helpers on fresh install', () => {
  it('sales funnel_leads_v2 does not call sales_phone_key(', () => {
    const yaml = readFileSync(new URL('./sales/flutics.yaml', import.meta.url), 'utf8');
    const start = yaml.indexOf('- name: funnel_leads_v2');
    expect(start).toBeGreaterThanOrEqual(0);
    const rest = yaml.slice(start);
    const next = rest.indexOf('\n  - name:', 1);
    const section = next === -1 ? rest : rest.slice(0, next);
    const sqlStart = section.indexOf('sql: |');
    expect(sqlStart).toBeGreaterThanOrEqual(0);
    const sqlBlock = section.slice(sqlStart);
    const sqlEnd = sqlBlock.indexOf('\n    columns:');
    const sql = sqlEnd === -1 ? sqlBlock : sqlBlock.slice(0, sqlEnd);
    expect(sql).not.toMatch(/sales_phone_key\s*\(/);
  });
});

describe('sales sample seed and clear cover fixed costs', () => {
  const yaml = readFileSync(new URL('./sales/flutics.yaml', import.meta.url), 'utf8');
  const seed = yaml.slice(yaml.indexOf('vendas_seed_sample()'), yaml.indexOf('vendas_clear_sample()'));
  const clear = yaml.slice(yaml.indexOf('vendas_clear_sample()'), yaml.indexOf('sales_reseed_legacy()'));

  it('vendas_seed_sample calls sales_seed_fixed_costs before sample_at', () => {
    expect(seed).toMatch(/perform \{schema\}\.sales_seed_fixed_costs\(\)/);
    const fixedAt = seed.indexOf('sales_seed_fixed_costs');
    const sampleAt = seed.indexOf('sample_at = now()');
    expect(fixedAt).toBeGreaterThanOrEqual(0);
    expect(sampleAt).toBeGreaterThan(fixedAt);
  });

  it('vendas_clear_sample removes sample fixed_costs', () => {
    expect(clear).toMatch(/'fixed_costs'/);
  });
});

describe('ops can still opt in to demo data', () => {
  for (const app of ['sales', 'billing', 'inventory', 'inbox'] as const) {
    const yaml = readFileSync(new URL(`./${app}/flutics.yaml`, import.meta.url), 'utf8');
    it(`${app} exposes can_seed for ops-admin`, () => {
      expect(yaml).toMatch(/- id: can_seed\n    description: [^\n]*\n    sql: select has_group\('ops-admin'\) as admin\n/);
    });
  }
});