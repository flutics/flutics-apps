import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const yaml = readFileSync(new URL('../flutics.yaml', import.meta.url), 'utf8');

describe('production default board stages on fresh install', () => {
  it('seeds work_orders stages only when none exist', () => {
    const start = yaml.indexOf('\n  stages:');
    expect(start).toBeGreaterThanOrEqual(0);
    const block = yaml.slice(start, yaml.indexOf('\n  custom_fields:', start));
    expect(block).toContain('production_seed_default_stages()');
    expect(block).toMatch(/if not exists \(select 1 from \{schema\}\.stages where entity = 'work_orders'/);
    expect(block).toContain("('work_orders', 'planejada', 'Planejada'");
    expect(block).toContain("('work_orders', 'concluida', 'Concluída'");
    expect(block).toContain('- "select {schema}.production_seed_default_stages()"');
  });
});