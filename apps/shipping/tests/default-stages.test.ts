import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('shipping default board stages on fresh install', () => {
  it('seeds shipments stages only when none exist', () => {
    const start = yaml.indexOf('\n  stages:');
    expect(start).toBeGreaterThanOrEqual(0);
    const block = yaml.slice(start, yaml.indexOf('\n  custom_fields:', start));
    expect(block).toContain('shipping_seed_default_stages()');
    expect(block).toMatch(/if not exists \(select 1 from \{schema\}\.stages where entity = 'shipments'/);
    expect(block).toContain("('shipments', 'separar', 'A separar'");
    expect(block).toContain("('shipments', 'entregue', 'Entregue'");
    expect(block).toContain('- "select {schema}.shipping_seed_default_stages()"');
  });
});